// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

let query = "";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(query),
}));

import RegistroPage from "./page";

afterEach(() => {
  cleanup();
});

describe("registro · link a iniciar sesión", () => {
  it("I-134 · el link de login no lleva un callbackUrl externo y sí uno interno", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ json: async () => ({ lotes: [] }) })),
    );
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
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ json: async () => ({ lotes: [] }) })),
    );
    query = "";
    render(<RegistroPage />);
    expect(screen.getByLabelText(label).getAttribute("autocomplete")).toBe(
      esperado,
    );
  });

  it("I-241 · Email tiene inputMode email", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ json: async () => ({ lotes: [] }) })),
    );
    query = "";
    render(<RegistroPage />);
    expect(screen.getByLabelText(/^Email/).getAttribute("inputmode")).toBe(
      "email",
    );
  });
});

describe("registro · título", () => {
  it("I-242 · el título es un h1 'Vecindar Univ 3'", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ json: async () => ({ lotes: [] }) })),
    );
    query = "";
    render(<RegistroPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Vecindar Univ 3" }),
    ).toBeTruthy();
  });
});
