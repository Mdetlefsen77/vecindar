// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import ComentarioForm from "./ComentarioForm";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

afterEach(() => {
  cleanup();
  refresh.mockClear();
});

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

  it("I-310 con 201 refresca la página y deja el campo vacío", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, status: 201, json: async () => ({}) })),
    );
    try {
      render(<ComentarioForm incidenteId={7} />);
      const campo = screen.getByLabelText(
        "Escribí un comentario",
      ) as HTMLTextAreaElement;
      fireEvent.change(campo, { target: { value: "Vi una moto" } });
      fireEvent.click(screen.getByRole("button", { name: "Comentar" }));

      await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
      expect(campo.value).toBe("");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("I-311 con 400 muestra el error en un role alert y conserva el texto", async () => {
    const mensaje = "El comentario puede tener hasta 1000 caracteres.";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 400,
        json: async () => ({ error: mensaje }),
      })),
    );
    try {
      render(<ComentarioForm incidenteId={7} />);
      const campo = screen.getByLabelText(
        "Escribí un comentario",
      ) as HTMLTextAreaElement;
      fireEvent.change(campo, { target: { value: "Vi una moto" } });
      fireEvent.click(screen.getByRole("button", { name: "Comentar" }));

      const alerta = await screen.findByRole("alert");
      expect(alerta.textContent).toBe(mensaje);
      expect(campo.value).toBe("Vi una moto");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("I-313 un envío que sale bien después de un 400 borra el aviso de error", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ error: "El comentario no puede estar vacío." }),
      })
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => ({}) });
    vi.stubGlobal("fetch", fetchMock);
    try {
      render(<ComentarioForm incidenteId={7} />);
      const campo = screen.getByLabelText(
        "Escribí un comentario",
      ) as HTMLTextAreaElement;
      fireEvent.change(campo, { target: { value: "Vi una moto" } });
      fireEvent.click(screen.getByRole("button", { name: "Comentar" }));
      await screen.findByRole("alert");

      fireEvent.click(screen.getByRole("button", { name: "Comentar" }));
      await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(screen.queryAllByRole("alert")).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("I-314 con un fetch pendiente, dos clics seguidos envían una sola vez y el botón queda deshabilitado con Enviando...", () => {
    const fetchMock = vi.fn(() => new Promise(() => {}));
    vi.stubGlobal("fetch", fetchMock);
    try {
      render(<ComentarioForm incidenteId={7} />);
      const campo = screen.getByLabelText("Escribí un comentario");
      fireEvent.change(campo, { target: { value: "Vi una moto" } });
      const boton = screen.getByRole("button", {
        name: "Comentar",
      }) as HTMLButtonElement;
      fireEvent.click(boton);
      fireEvent.click(boton);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(boton.disabled).toBe(true);
      expect(boton.textContent).toBe("Enviando...");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    [
      "falla de red",
      () => vi.fn().mockRejectedValue(new Error("Failed to fetch")),
    ],
    [
      "500 con cuerpo que no es JSON",
      () =>
        vi.fn().mockResolvedValue({
          ok: false,
          status: 500,
          json: async () => {
            throw new SyntaxError("Unexpected token <");
          },
        }),
    ],
  ])(
    "I-315 con %s muestra Error al enviar el comentario. en un alert",
    async (_caso, crearFetch) => {
      vi.stubGlobal("fetch", crearFetch());
      try {
        render(<ComentarioForm incidenteId={7} />);
        fireEvent.change(screen.getByLabelText("Escribí un comentario"), {
          target: { value: "Vi una moto" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Comentar" }));

        const alerta = await screen.findByRole("alert");
        expect(alerta.textContent).toBe("Error al enviar el comentario.");
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );

  it("I-316 (a) montado con incidenteId 12 manda el fetch a /api/incidentes/12/comentarios", () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({}) }));
    vi.stubGlobal("fetch", fetchMock);
    try {
      render(<ComentarioForm incidenteId={12} />);
      fireEvent.change(screen.getByLabelText("Escribí un comentario"), {
        target: { value: "Vi una moto" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Comentar" }));

      const [url] = fetchMock.mock.calls[0] as unknown as [string];
      expect(url).toBe("/api/incidentes/12/comentarios");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
