// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import AccionesMascota from "./AccionesMascota";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AccionesMascota", () => {
  it("I-260 el error de una acción que falla es un alert en text-red-700", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: "No se pudo actualizar" }),
      }),
    );
    render(
      <AccionesMascota
        mascotaId={1}
        estadoActual={true}
        esDuenio={true}
        puedeGestionar={false}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Marcar como resuelta/ }),
    );
    const alerta = await screen.findByRole("alert");
    expect(alerta.textContent).toBe("No se pudo actualizar");
    expect(Array.from(alerta.classList)).toContain("text-red-700");
    expect(Array.from(alerta.classList)).not.toContain("text-red-600");
  });
});
