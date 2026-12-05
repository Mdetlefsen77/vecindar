// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import CompartirBoton from "./CompartirBoton";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("CompartirBoton", () => {
  it("I-275 · el «Compartido ✓» se lee en verde oscuro (text-green-700, no text-green-600)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ ok: true, mensaje: "Hola vecinos" }),
      })),
    );
    vi.stubGlobal("navigator", { share: vi.fn(async () => {}) });

    render(<CompartirBoton tipoEvento="INCIDENTE" entidadId={1} />);
    fireEvent.click(
      screen.getByRole("button", { name: /Compartir en el grupo/ }),
    );

    const texto = await screen.findByText(/Compartido ✓/);
    expect(texto.className).toContain("text-green-700");
    expect(texto.className).not.toContain("text-green-600");
  });
});
