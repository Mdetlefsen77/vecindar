// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import BotonSOS from "./BotonSOS";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({
    ok: true,
    status: 201,
    json: async () => ({
      id: 1,
      estado: "ENVIADO",
      createdAt: "2026-01-01T12:00:00.000Z",
      atendioPor: null,
      comentarios: [],
    }),
  });
  vi.stubGlobal("fetch", fetchMock);
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: {
      getCurrentPosition: (ok: (p: unknown) => void) =>
        ok({ coords: { latitude: -34.5, longitude: -58.25 } }),
    },
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function posts() {
  return fetchMock.mock.calls.filter(([, init]) => init?.method === "POST");
}

describe("BotonSOS · mantener presionado", () => {
  it("I-194 · a los 2000 ms de mantener, envía POST /api/panico con la ubicación", async () => {
    render(<BotonSOS alertaActivaInicial={null} />);
    fireEvent.pointerDown(screen.getByText("SOS"));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1999);
    });
    expect(posts()).toHaveLength(0);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(posts()).toHaveLength(1);
    const [url, init] = posts()[0];
    expect(url).toBe("/api/panico");
    expect(JSON.parse(init.body)).toEqual({ latitud: -34.5, longitud: -58.25 });
  });

  it("I-195 · soltar a los 1500 ms no envía nada", async () => {
    render(<BotonSOS alertaActivaInicial={null} />);
    fireEvent.pointerDown(screen.getByText("SOS"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    fireEvent.pointerUp(screen.getByText("SOS"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(posts()).toHaveLength(0);
  });

  it("I-196 · salir del botón a los 1500 ms no envía nada", async () => {
    render(<BotonSOS alertaActivaInicial={null} />);
    fireEvent.pointerDown(screen.getByText("SOS"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    fireEvent.pointerLeave(screen.getByText("SOS"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(posts()).toHaveLength(0);
  });

  it("I-205 · dos toques seguidos y soltar a los 1500 ms no envía nada", async () => {
    render(<BotonSOS alertaActivaInicial={null} />);
    fireEvent.pointerDown(screen.getByText("SOS"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    fireEvent.pointerDown(screen.getByText("SOS"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    fireEvent.pointerUp(screen.getByText("SOS"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500);
    });
    expect(posts()).toHaveLength(0);
  });

  it("I-197 · el SOS es un button con el nombre accesible de mantener presionado", () => {
    render(<BotonSOS alertaActivaInicial={null} />);
    expect(
      screen.getByRole("button", {
        name: "Mantener presionado 2 segundos para enviar alerta SOS",
      }),
    ).toBeTruthy();
  });

  it.each([
    ["Espacio", " "],
    ["Enter", "Enter"],
  ])(
    "I-198 · keyDown %s y 2000 ms envía un solo POST /api/panico",
    async (_nombre, key) => {
      render(<BotonSOS alertaActivaInicial={null} />);
      fireEvent.keyDown(
        screen.getByRole("button", {
          name: "Mantener presionado 2 segundos para enviar alerta SOS",
        }),
        { key },
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1999);
      });
      expect(posts()).toHaveLength(0);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      expect(posts()).toHaveLength(1);
      expect(posts()[0][0]).toBe("/api/panico");
    },
  );

  it("I-199 · keyDown Espacio y keyUp a los 1500 ms no envía nada", async () => {
    render(<BotonSOS alertaActivaInicial={null} />);
    const boton = screen.getByRole("button", {
      name: "Mantener presionado 2 segundos para enviar alerta SOS",
    });
    fireEvent.keyDown(boton, { key: " " });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    fireEvent.keyUp(boton, { key: " " });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(posts()).toHaveLength(0);
  });

  async function avanzar(ms: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  }

  it("I-200 · tecla repetida y soltar a los 1900 ms no envía nada", async () => {
    render(<BotonSOS alertaActivaInicial={null} />);
    const boton = screen.getByRole("button", {
      name: "Mantener presionado 2 segundos para enviar alerta SOS",
    });
    fireEvent.keyDown(boton, { key: " " });
    for (let i = 0; i < 3; i++) {
      await avanzar(500);
      fireEvent.keyDown(boton, { key: " ", repeat: true });
    }
    await avanzar(400);
    fireEvent.keyUp(boton, { key: " " });
    await avanzar(2100);
    expect(posts()).toHaveLength(0);
  });

  it("I-200 · tecla repetida y sostenida envía un solo POST a los 2000 ms", async () => {
    render(<BotonSOS alertaActivaInicial={null} />);
    const boton = screen.getByRole("button", {
      name: "Mantener presionado 2 segundos para enviar alerta SOS",
    });
    fireEvent.keyDown(boton, { key: " " });
    for (let i = 0; i < 3; i++) {
      await avanzar(500);
      fireEvent.keyDown(boton, { key: " ", repeat: true });
    }
    await avanzar(499);
    expect(posts()).toHaveLength(0);
    await avanzar(1);
    expect(posts()).toHaveLength(1);
    await avanzar(2000);
    expect(posts()).toHaveLength(1);
  });

  it("I-206 · keyDown Espacio y blur a los 1500 ms no envía nada", async () => {
    render(<BotonSOS alertaActivaInicial={null} />);
    const boton = screen.getByRole("button", {
      name: "Mantener presionado 2 segundos para enviar alerta SOS",
    });
    fireEvent.keyDown(boton, { key: " " });
    await avanzar(1500);
    fireEvent.blur(boton);
    await avanzar(1500);
    expect(posts()).toHaveLength(0);
  });

  it.each([
    ["a", "a"],
    ["Tab", "Tab"],
  ])("I-201 · keyDown %s y 2000 ms no envía nada", async (_nombre, key) => {
    render(<BotonSOS alertaActivaInicial={null} />);
    fireEvent.keyDown(
      screen.getByRole("button", {
        name: "Mantener presionado 2 segundos para enviar alerta SOS",
      }),
      { key },
    );
    await avanzar(2000);
    expect(posts()).toHaveLength(0);
  });

  it.each([
    ["dedo", (boton: HTMLElement) => fireEvent.pointerDown(boton)],
    ["Espacio", (boton: HTMLElement) => fireEvent.keyDown(boton, { key: " " })],
  ])(
    "I-207 · sostener (%s) y desmontar a los 500 ms no envía nada",
    async (_nombre, sostener) => {
      const { unmount } = render(<BotonSOS alertaActivaInicial={null} />);
      sostener(
        screen.getByRole("button", {
          name: "Mantener presionado 2 segundos para enviar alerta SOS",
        }),
      );
      await avanzar(500);
      unmount();
      await avanzar(2500);
      expect(posts()).toHaveLength(0);
    },
  );

  it("I-202 · mientras se sostiene, 'Soltá para cancelar…' está en un role=status", async () => {
    render(<BotonSOS alertaActivaInicial={null} />);
    fireEvent.pointerDown(screen.getByText("SOS"));
    await avanzar(500);
    const estado = screen.getByText("Soltá para cancelar...");
    expect(estado.getAttribute("role")).toBe("status");
  });

  it("I-202 · mientras se envía, 'Enviando alerta…' está en un role=status", async () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    render(<BotonSOS alertaActivaInicial={null} />);
    fireEvent.pointerDown(screen.getByText("SOS"));
    await avanzar(2000);
    expect(posts()).toHaveLength(1);
    const estado = screen.getByText("Enviando alerta...");
    expect(estado.getAttribute("role")).toBe("status");
  });

  it("I-203 · si el POST responde 500, el error está en un role=alert", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ error: "No se pudo enviar" }),
    });
    render(<BotonSOS alertaActivaInicial={null} />);
    fireEvent.pointerDown(screen.getByText("SOS"));
    await avanzar(2000);
    expect(posts()).toHaveLength(1);
    const error = screen.getByText("No se pudo enviar");
    expect(error.getAttribute("role")).toBe("alert");
  });

  function clases(el: HTMLElement) {
    return Array.from(el.classList);
  }

  it("I-204 · la instrucción es text-lg y el recordatorio text-base, los dos text-gray-700", () => {
    render(<BotonSOS alertaActivaInicial={null} />);
    const instruccion = screen.getByText(/^Mantené presionado el botón/);
    expect(clases(instruccion)).toEqual(
      expect.arrayContaining(["text-lg", "text-gray-700"]),
    );
    const recordatorio = screen.getByText(
      "Mantené presionado 2 segundos para activar",
    );
    expect(clases(recordatorio)).toEqual(
      expect.arrayContaining(["text-base", "text-gray-700"]),
    );
  });

  it("I-204 · 'Soltá para cancelar…' y 'Enviando alerta…' son text-lg", async () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    render(<BotonSOS alertaActivaInicial={null} />);
    fireEvent.pointerDown(screen.getByText("SOS"));
    await avanzar(500);
    expect(clases(screen.getByText("Soltá para cancelar..."))).toContain(
      "text-lg",
    );
    await avanzar(1500);
    expect(clases(screen.getByText("Enviando alerta..."))).toContain("text-lg");
  });

  it("I-204 · el error es text-red-700 y text-base", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ error: "No se pudo enviar" }),
    });
    render(<BotonSOS alertaActivaInicial={null} />);
    fireEvent.pointerDown(screen.getByText("SOS"));
    await avanzar(2000);
    expect(clases(screen.getByText("No se pudo enviar"))).toEqual(
      expect.arrayContaining(["text-red-700", "text-base"]),
    );
  });

  it.each([
    [
      "la descripción del estado",
      /^Tu alerta fue enviada\. Esperando que el equipo/,
    ],
    ["'Enviada a las…'", /^Enviada a las/],
  ])(
    "I-208 · con una alerta ENVIADO, %s es text-base text-gray-700",
    (_nombre, texto) => {
      render(
        <BotonSOS
          alertaActivaInicial={{
            id: 1,
            estado: "ENVIADO",
            createdAt: "2026-01-01T12:00:00.000Z",
            atendioPor: null,
            comentarios: [],
          }}
        />,
      );
      expect(clases(screen.getByText(texto))).toEqual(
        expect.arrayContaining(["text-base", "text-gray-700"]),
      );
    },
  );
});
