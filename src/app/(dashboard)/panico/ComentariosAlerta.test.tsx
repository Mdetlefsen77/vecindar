// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import ComentariosAlerta, {
  type ComentarioAlertaData,
} from "./ComentariosAlerta";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function comentario(rol: string): ComentarioAlertaData {
  return {
    id: 1,
    texto: "Voy para allá",
    createdAt: "2026-01-01T12:00:00.000Z",
    usuario: { id: 7, nombre: "Ana", apellido: "Pérez", rol },
  };
}

describe("ComentariosAlerta", () => {
  it("I-209 · la firma del equipo se lee en text-sm text-blue-700", () => {
    render(
      <ComentariosAlerta
        alertaId={1}
        comentarios={[comentario("SEGURIDAD")]}
        cerrada={true}
      />,
    );
    const firma = screen.getByText(/\(equipo\)/);
    expect(Array.from(firma.classList)).toEqual(
      expect.arrayContaining(["text-sm", "text-blue-700"]),
    );
  });

  it("I-210 · la firma de un vecino se lee en text-sm", () => {
    render(
      <ComentariosAlerta
        alertaId={1}
        comentarios={[comentario("VECINO")]}
        cerrada={true}
      />,
    );
    const firma = screen.getByText(/Ana Pérez/);
    expect(firma.textContent).not.toContain("(equipo)");
    expect(Array.from(firma.classList)).toContain("text-sm");
  });

  it("I-213 · el error al comentar se lee en text-sm text-red-700", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ error: "No se pudo comentar" }),
      })),
    );
    render(<ComentariosAlerta alertaId={1} comentarios={[]} cerrada={false} />);
    fireEvent.change(screen.getByLabelText("Escribir un mensaje"), {
      target: { value: "Hola" },
    });
    fireEvent.click(screen.getByText("Enviar"));
    const mensaje = await screen.findByText("No se pudo comentar");
    expect(Array.from(mensaje.classList)).toEqual(
      expect.arrayContaining(["text-sm", "text-red-700"]),
    );
  });
});
