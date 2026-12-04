// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import ComentarioForm from "./ComentarioForm";

afterEach(() => cleanup());

describe("ComentarioForm", () => {
  it("I-252 el campo del comentario tiene borde y placeholder gray-500 y anillo de foco de marca", () => {
    render(<ComentarioForm requerimientoId={1} />);
    const campo = screen.getByLabelText("Escribí un comentario");
    expect(campo.classList.contains("border-gray-500")).toBe(true);
    expect(campo.classList.contains("placeholder-gray-500")).toBe(true);
    expect(campo.classList.contains("focus:ring-brand")).toBe(true);
    expect(campo.classList.contains("border-gray-200")).toBe(false);
    expect(campo.classList.contains("placeholder-gray-400")).toBe(false);
    expect(campo.classList.contains("focus:ring-blue-300")).toBe(false);
  });

  it("I-255 el error de un POST fallido se lee: text-sm y text-red-700", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 500,
        json: async () => ({ error: "No se pudo comentar" }),
      })),
    );
    try {
      render(<ComentarioForm requerimientoId={1} />);
      fireEvent.change(screen.getByLabelText("Escribí un comentario"), {
        target: { value: "Hola" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Comentar" }));
      const alerta = await screen.findByRole("alert");
      expect(alerta.textContent).toBe("No se pudo comentar");
      expect(alerta.classList.contains("text-sm")).toBe(true);
      expect(alerta.classList.contains("text-red-700")).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
