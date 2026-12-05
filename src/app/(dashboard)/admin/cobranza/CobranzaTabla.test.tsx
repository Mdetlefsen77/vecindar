// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

import CobranzaTabla, { type FilaCobranza } from "./CobranzaTabla";

const fila: FilaCobranza = {
  id: 7,
  nombre: "Ana Pérez",
  nombrePila: "Ana",
  telefono: null,
  conPush: true,
  mesesVencidos: 0,
  deuda: 0,
  lote: "Mz 1 · Lt 2",
  estado: "al_dia",
  vigenteHasta: null,
  montoMensual: 1000,
  montoPropio: null,
  exento: false,
  notaInterna: null,
  ultimoPago: null,
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("CobranzaTabla · errores del modal Gestionar", () => {
  it("I-271 · un POST de pago que responde 500 muestra el error con role=alert y text-red-700", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ error: "Falla del servidor" }),
      })),
    );
    render(<CobranzaTabla filas={[fila]} periodoActual="2026-12" />);
    fireEvent.click(screen.getByRole("button", { name: "Gestionar" }));
    fireEvent.click(screen.getByRole("button", { name: "Registrar pago" }));
    const alerta = await screen.findByRole("alert");
    expect(alerta.textContent).toBe("Falla del servidor");
    expect(alerta.className).toContain("text-red-700");
    expect(alerta.className).not.toContain("text-red-600");
  });
});
