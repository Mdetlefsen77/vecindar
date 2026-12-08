// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import ComentarioForm from "./ComentarioForm";

afterEach(() => cleanup());

describe("ComentarioForm del incidente", () => {
  it("I-306 el campo admite 1000 caracteres, envía { texto } al POST del incidente 7 y el botón se deshabilita con vacío o solo espacios", () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({}) }));
    vi.stubGlobal("fetch", fetchMock);
    try {
      render(<ComentarioForm incidenteId={7} />);
      const campo = screen.getByLabelText(
        "Escribí un comentario",
      ) as HTMLTextAreaElement;
      const boton = screen.getByRole("button", {
        name: "Comentar",
      }) as HTMLButtonElement;

      expect(campo.maxLength).toBe(1000);
      expect(boton.disabled).toBe(true);

      fireEvent.change(campo, { target: { value: "   " } });
      expect(boton.disabled).toBe(true);

      fireEvent.change(campo, { target: { value: "Vi una moto" } });
      expect(boton.disabled).toBe(false);
      fireEvent.click(boton);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0] as unknown as [
        string,
        RequestInit,
      ];
      expect(url).toBe("/api/incidentes/7/comentarios");
      expect(init.method).toBe("POST");
      expect(init.body).toBe('{"texto":"Vi una moto"}');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
