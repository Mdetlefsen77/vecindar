// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

let query = "";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(query),
}));

import RegistroPage from "./page";

function stubLotes(lotes: unknown[] = []) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ json: async () => ({ lotes }) })),
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("registro · link a iniciar sesión", () => {
  it("I-134 · el link de login no lleva un callbackUrl externo y sí uno interno", async () => {
    stubLotes();
    query = "callbackUrl=" + encodeURIComponent("https://otro.sitio");
    render(<RegistroPage />);
    expect(screen.getByText("Iniciá sesión").getAttribute("href")).toBe(
      "/login",
    );
    cleanup();

    query = "callbackUrl=" + encodeURIComponent("/incidentes/12");
    render(<RegistroPage />);
    await vi.waitFor(() =>
      expect(screen.getByText("Iniciá sesión").getAttribute("href")).toBe(
        "/login?callbackUrl=%2Fincidentes%2F12",
      ),
    );
  });
});

describe("registro · autocompletado", () => {
  it.each([
    ["Nombre", /^Nombre/, "given-name"],
    ["Apellido", /^Apellido/, "family-name"],
    ["Email", /^Email/, "email"],
    ["Teléfono", /^Teléfono/, "tel"],
    ["Contraseña", /^Contraseña/, "new-password"],
    ["Confirmar contraseña", /^Confirmar contraseña/, "new-password"],
  ])("I-240 · %s tiene su autoComplete", (_nombre, label, esperado) => {
    stubLotes();
    query = "";
    render(<RegistroPage />);
    expect(screen.getByLabelText(label).getAttribute("autocomplete")).toBe(
      esperado,
    );
  });

  it("I-241 · Email tiene inputMode email", () => {
    stubLotes();
    query = "";
    render(<RegistroPage />);
    expect(screen.getByLabelText(/^Email/).getAttribute("inputmode")).toBe(
      "email",
    );
  });
});

describe("registro · título", () => {
  it("I-242 · el título es un h1 'Vecindar Univ 3'", () => {
    stubLotes();
    query = "";
    render(<RegistroPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Vecindar Univ 3" }),
    ).toBeTruthy();
  });
});

describe("registro · campos grandes", () => {
  it.each([
    ["Nombre", /^Nombre/],
    ["Apellido", /^Apellido/],
    ["Email", /^Email/],
    ["Teléfono", /^Teléfono/],
    ["Contraseña", /^Contraseña/],
    ["Confirmar contraseña", /^Confirmar contraseña/],
    ["Lote", /^Tu lote/],
  ])("I-243 · %s tiene el estilo de campo grande", async (_nombre, label) => {
    stubLotes([
      {
        id: 1,
        numero: "7",
        calleFrente: "Calle 1",
        manzana: { numero: "3", zona: "Norte" },
      },
    ]);
    query = "";
    render(<RegistroPage />);
    const campo = await screen.findByLabelText(label);
    const clases = campo.className.split(/\s+/);
    for (const c of [
      "rounded-xl",
      "min-h-[44px]",
      "text-base",
      "border-gray-500",
      "focus:ring-brand",
    ]) {
      expect(clases).toContain(c);
    }
    expect(clases).not.toContain("rounded-md");
    expect(clases).not.toContain("sm:text-sm");
  });
});

describe("registro · placeholder legible", () => {
  it.each([
    ["Nombre", /^Nombre/],
    ["Apellido", /^Apellido/],
    ["Email", /^Email/],
    ["Teléfono", /^Teléfono/],
    ["Contraseña", /^Contraseña/],
    ["Confirmar contraseña", /^Confirmar contraseña/],
  ])("I-247 · %s tiene placeholder-gray-500", async (_nombre, label) => {
    stubLotes();
    query = "";
    render(<RegistroPage />);
    const campo = await screen.findByLabelText(label);
    const clases = campo.className.split(/\s+/);
    expect(clases).toContain("placeholder-gray-500");
    expect(clases).not.toContain("placeholder-gray-400");
  });
});

describe("registro · botón de envío", () => {
  it("I-244 · Solicitar registro tiene el estilo de botón grande", () => {
    stubLotes();
    query = "";
    render(<RegistroPage />);
    const clases = screen
      .getByRole("button", { name: "Solicitar registro" })
      .className.split(/\s+/);
    for (const c of ["bg-brand", "rounded-xl", "min-h-[48px]"]) {
      expect(clases).toContain(c);
    }
    expect(clases).not.toContain("bg-blue-600");
  });
});

describe("registro · envío completo", () => {
  it("I-245 · el POST lleva los seis datos y el botón del diálogo de éxito es grande", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.startsWith("/api/lotes")
        ? {
            ok: true,
            json: async () => ({
              lotes: [
                {
                  id: 1,
                  numero: "7",
                  calleFrente: "Calle 1",
                  manzana: { numero: "3", zona: "Norte" },
                },
              ],
            }),
          }
        : { ok: true, status: 201, json: async () => ({}) },
    );
    vi.stubGlobal("fetch", fetchMock);
    query = "";
    render(<RegistroPage />);

    const escribir = async (label: RegExp, value: string) =>
      fireEvent.change(await screen.findByLabelText(label), {
        target: { value },
      });
    await escribir(/^Nombre/, "Ana");
    await escribir(/^Apellido/, "Pérez");
    await escribir(/^Email/, "ana@mail.com");
    await escribir(/^Teléfono/, "351 555-1234");
    await escribir(/^Contraseña/, "secreto1");
    await escribir(/^Confirmar contraseña/, "secreto1");
    await escribir(/^Tu lote/, "1");
    fireEvent.click(screen.getByRole("button", { name: "Solicitar registro" }));

    const volver = await screen.findByRole("button", {
      name: "Volver al inicio de sesión",
    });
    const post = fetchMock.mock.calls.find(
      (c) => c[0] === "/api/usuarios",
    ) as unknown as [string, { method: string; body: string }];
    expect(post[1].method).toBe("POST");
    expect(JSON.parse(post[1].body)).toEqual({
      nombre: "Ana",
      apellido: "Pérez",
      email: "ana@mail.com",
      password: "secreto1",
      telefono: "351 555-1234",
      loteId: "1",
    });
    const clases = volver.className.split(/\s+/);
    for (const c of ["bg-brand", "rounded-xl", "min-h-[48px]"]) {
      expect(clases).toContain(c);
    }
    expect(clases).not.toContain("bg-blue-600");
  });
});
