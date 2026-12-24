// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

const { push, imageUploadProps } = vi.hoisted(() => ({
  push: vi.fn(),
  imageUploadProps: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh: vi.fn() }),
}));
vi.mock("@/components/forms/ImageUpload", () => ({
  default: (props: unknown) => {
    imageUploadProps(props);
    return null;
  },
}));
vi.mock("@/app/(dashboard)/incidentes/nuevo/SelectorUbicacionLazy", () => ({
  default: ({
    onChange,
  }: {
    onChange: (c: { lat: number; lng: number }) => void;
  }) => (
    <button
      type="button"
      onClick={() => onChange({ lat: -31.4951, lng: -64.2788 })}
    >
      marcar
    </button>
  ),
}));

import ReportarClimaPage from "./page";

afterEach(() => {
  cleanup();
  push.mockClear();
  imageUploadProps.mockClear();
  vi.unstubAllGlobals();
});

function stubFetch() {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    status: 201,
    json: async () => ({ id: 1 }),
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function subirFotos(urls: string[]) {
  const props = imageUploadProps.mock.calls.at(-1)![0] as {
    onChange: (v: string[]) => void;
  };
  act(() => props.onChange(urls));
}

describe("clima/reportar", () => {
  it("I-382 · enviar manda tipo, detalle, fotos y punto, y con 201 va a /clima", async () => {
    const fetchMock = stubFetch();
    render(<ReportarClimaPage />);
    fireEvent.click(screen.getByRole("button", { name: /Calle anegada/ }));
    fireEvent.change(screen.getByLabelText(/Detalle/), {
      target: { value: "Agua hasta la vereda" },
    });
    subirFotos([
      "https://x.supabase.co/a.jpg",
      "https://x.supabase.co/b.jpg",
      "https://x.supabase.co/c.jpg",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "marcar" }));
    fireEvent.click(screen.getByRole("button", { name: /Enviar/ }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/clima"));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/clima/reportes");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      tipo: "CALLE_ANEGADA",
      detalle: "Agua hasta la vereda",
      imagenes: [
        "https://x.supabase.co/a.jpg",
        "https://x.supabase.co/b.jpg",
        "https://x.supabase.co/c.jpg",
      ],
      latitud: -31.4951,
      longitud: -64.2788,
    });
  });

  it.each([
    ["Granizo", "GRANIZO"],
    ["Lluvia fuerte", "LLUVIA_FUERTE"],
    ["Viento fuerte", "VIENTO_FUERTE"],
    ["Calle anegada", "CALLE_ANEGADA"],
  ])("I-382 · el botón %s manda tipo %s", async (rotulo, tipo) => {
    const fetchMock = stubFetch();
    render(<ReportarClimaPage />);
    fireEvent.click(screen.getByRole("button", { name: new RegExp(rotulo) }));
    fireEvent.click(screen.getByRole("button", { name: "marcar" }));
    fireEvent.click(screen.getByRole("button", { name: /Enviar/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).tipo).toBe(tipo);
  });

  it("I-382 · sin subir fotos el cuerpo lleva imagenes: []", async () => {
    const fetchMock = stubFetch();
    render(<ReportarClimaPage />);
    fireEvent.click(screen.getByRole("button", { name: /Granizo/ }));
    fireEvent.click(screen.getByRole("button", { name: "marcar" }));
    fireEvent.click(screen.getByRole("button", { name: /Enviar/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const cuerpo = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(cuerpo.imagenes).toEqual([]);
  });

  it.each([
    [429, "Podés reportar el clima hasta 5 veces por día."],
    [400, "Marcá en el mapa dónde es, dentro del barrio."],
  ])(
    "I-383 · con %i muestra el error del servidor y no navega",
    async (status, error) => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: false,
        status,
        json: async () => ({ error }),
      });
      vi.stubGlobal("fetch", fetchMock);
      render(<ReportarClimaPage />);
      fireEvent.click(screen.getByRole("button", { name: /Granizo/ }));
      fireEvent.click(screen.getByRole("button", { name: "marcar" }));
      fireEvent.click(screen.getByRole("button", { name: /Enviar/ }));
      const alerta = await screen.findByRole("alert");
      expect(alerta.textContent).toBe(error);
      expect(push).not.toHaveBeenCalled();
    },
  );

  it("I-385 · el tipo elegido queda marcado con aria-pressed y sus colores", () => {
    render(<ReportarClimaPage />);
    const nombres = [
      /Granizo/,
      /Lluvia fuerte/,
      /Viento fuerte/,
      /Calle anegada/,
    ];
    const botones = nombres.map((n) => screen.getByRole("button", { name: n }));
    function comprobar(elegido: number) {
      botones.forEach((b, i) => {
        if (i === elegido) {
          expect(b.getAttribute("aria-pressed")).toBe("true");
          expect(b.className).toContain(
            "border-blue-600 bg-blue-50 text-blue-800",
          );
        } else {
          expect(b.getAttribute("aria-pressed")).toBe("false");
          expect(b.className).toContain("border-gray-200 text-gray-700");
        }
      });
    }
    fireEvent.click(botones[2]);
    comprobar(2);
    fireEvent.click(botones[0]);
    comprobar(0);
  });

  it("I-386 · el mapa va en un fieldset ¿Dónde? con la instrucción y el estado del punto", () => {
    render(<ReportarClimaPage />);
    const grupo = screen.getByRole("group", { name: "¿Dónde?" });
    expect(grupo.tagName).toBe("FIELDSET");
    expect(grupo.querySelector("legend")!.textContent).toBe("¿Dónde?");
    expect(grupo.textContent).toContain("tocá el mapa para marcar");
    expect(grupo.textContent).toContain("Aún no marcaste el punto");
    expect(grupo.textContent).not.toContain("✓ Punto marcado");
    fireEvent.click(screen.getByRole("button", { name: "marcar" }));
    expect(grupo.textContent).toContain("✓ Punto marcado");
    expect(grupo.textContent).not.toContain("Aún no marcaste el punto");
  });

  it("I-391 · el estado del punto está en un role=status que se actualiza", () => {
    render(<ReportarClimaPage />);
    const estado = screen.getByRole("status");
    expect(estado.textContent).toBe("Aún no marcaste el punto");
    fireEvent.click(screen.getByRole("button", { name: "marcar" }));
    expect(screen.getByRole("status")).toBe(estado);
    expect(estado.textContent).toBe("✓ Punto marcado");
  });

  it("I-387 · ImageUpload recibe label Fotos, sin repetir (opcional), y acepta hasta 3", () => {
    render(<ReportarClimaPage />);
    const props = imageUploadProps.mock.calls.at(-1)![0] as {
      label: string;
      multiple: boolean;
      maxFiles: number;
    };
    expect(props.label).toBe("Fotos");
    expect(props.multiple).toBe(true);
    expect(props.maxFiles).toBe(3);
  });

  it("I-388 · envío: botón Enviando… deshabilitado, vuelve tras 400, error de red y cuerpo no JSON", async () => {
    let resolver!: (v: unknown) => void;
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(new Promise((r) => (resolver = r)));
    vi.stubGlobal("fetch", fetchMock);
    render(<ReportarClimaPage />);
    fireEvent.click(screen.getByRole("button", { name: /Viento fuerte/ }));
    fireEvent.click(screen.getByRole("button", { name: "Enviar reporte" }));
    const enviando = await screen.findByRole("button", { name: "Enviando…" });
    expect((enviando as HTMLButtonElement).disabled).toBe(true);
    await act(async () => {
      resolver({ ok: false, status: 400, json: async () => ({ error: "x" }) });
    });
    const volvio = await screen.findByRole("button", {
      name: "Enviar reporte",
    });
    expect((volvio as HTMLButtonElement).disabled).toBe(false);

    fetchMock.mockRejectedValueOnce(new Error("red"));
    fireEvent.click(volvio);
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Ocurrió un error de red.",
    );
    expect(push).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => {
        throw new SyntaxError("no json");
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar reporte" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        "No se pudo enviar el reporte.",
      ),
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("I-389 · enlace ← Pronóstico a /clima antes del h1", () => {
    render(<ReportarClimaPage />);
    const enlace = screen.getByRole("link", { name: "← Pronóstico" });
    expect(enlace.getAttribute("href")).toBe("/clima");
    expect(enlace.className).toContain("min-h-[44px]");
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(
      enlace.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("I-490 · sin elegir tipo, el grupo ¿Qué pasa? aclara después de los botones que puede llegar una notificación", () => {
    render(<ReportarClimaPage />);
    const grupo = screen.getByRole("group", { name: "¿Qué pasa?" });
    const aclaracion = grupo.querySelector("p");
    expect(aclaracion?.textContent).toBe(
      "🔔 A los vecinos les puede llegar una notificación con lo que escribas.",
    );
    expect(aclaracion!.className).toBe("mt-2 text-base text-gray-700");
    const emoji = aclaracion!.querySelector("span")!;
    expect(emoji.textContent).toBe("🔔");
    expect(emoji.getAttribute("aria-hidden")).toBe("true");
    const ultimoTipo = screen.getByRole("button", { name: /Calle anegada/ });
    expect(
      ultimoTipo.compareDocumentPosition(aclaracion!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
