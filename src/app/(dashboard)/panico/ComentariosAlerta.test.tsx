// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import ComentariosAlerta, {
  type ComentarioAlertaData,
} from "./ComentariosAlerta";

afterEach(cleanup);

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
});
