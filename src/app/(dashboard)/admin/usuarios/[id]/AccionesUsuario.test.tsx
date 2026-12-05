// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

import AccionesUsuario from "./AccionesUsuario";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AccionesUsuario · errores", () => {
  it("I-270 · un PATCH que responde 500 muestra el error con role=alert y text-red-700", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ error: "Falla del servidor" }),
      })),
    );
    render(
      <AccionesUsuario
        usuarioId={5}
        rolActual="VECINO"
        verificado={false}
        estadoPrueba="definitivo"
        finPrueba={null}
        esUnoMismo={false}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Aprobar definitivo/ }));
    const alerta = await screen.findByRole("alert");
    expect(alerta.textContent).toBe("Falla del servidor");
    expect(alerta.className).toContain("text-red-700");
    expect(alerta.className).not.toContain("text-red-600");
  });
});
