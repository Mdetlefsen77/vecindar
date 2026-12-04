// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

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
