// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import L from "leaflet";
import { afterEach, describe, expect, it, vi } from "vitest";
import MapaReportes, { type PinClima } from "@/components/clima/MapaReportes";
import { BARRIO_ZOOM } from "@/lib/barrio/constantes";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function pin(id: number, latitud: number): PinClima {
  return {
    id,
    tipo: "GRANIZO",
    detalle: null,
    imagenes: [],
    latitud,
    longitud: -64.277,
    createdAt: new Date("2026-12-23T17:55:00-03:00"),
  };
}

describe("MapaReportes (HU-39)", () => {
  it("I-442 · dibuja un mapa de Leaflet con un marcador por reporte", async () => {
    const { container } = render(
      <MapaReportes reportes={[pin(1, -31.495), pin(2, -31.497)]} />,
    );

    // El mapa se carga con un import dinámico, que la primera vez tarda.
    await waitFor(
      () =>
        expect(
          container.querySelectorAll(".leaflet-container .leaflet-marker-icon"),
        ).toHaveLength(2),
      { timeout: 4000 },
    );
    expect(container.querySelectorAll(".leaflet-container")).toHaveLength(1);
  });

  it("I-456 · al desmontarse destruye el mapa de Leaflet", async () => {
    const { container, unmount } = render(
      <MapaReportes reportes={[pin(1, -31.495)]} />,
    );
    const mapa = await waitFor(
      () => {
        const elemento = container.querySelector(".leaflet-container");
        expect(elemento).not.toBeNull();
        return elemento!;
      },
      { timeout: 4000 },
    );

    unmount();

    // React saca el recuadro entero; lo de adentro solo lo quita Leaflet.
    expect(mapa.querySelector(".leaflet-map-pane")).toBeNull();
  });
});

describe("MapaReportes · encuadre (HU-39)", () => {
  // jsdom no calcula tamaños: sin esto Leaflet ve un contenedor de 0 × 0.
  function medirContenedor() {
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(340);
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(220);
  }

  // Centro de cada marcador, en píxeles desde la esquina del recuadro.
  async function centros(reportes: PinClima[]) {
    medirContenedor();
    const { container, rerender } = render(
      <MapaReportes reportes={reportes} />,
    );
    await waitFor(
      () =>
        expect(container.querySelectorAll(".leaflet-marker-icon")).toHaveLength(
          reportes.length,
        ),
      { timeout: 4000 },
    );
    return { container, puntos: posiciones(container), rerender };
  }

  function posiciones(container: HTMLElement) {
    const panel = L.DomUtil.getPosition(
      container.querySelector<HTMLElement>(".leaflet-map-pane")!,
    );
    return [
      ...container.querySelectorAll<HTMLElement>(".leaflet-marker-icon"),
    ].map((marcador) => L.DomUtil.getPosition(marcador).add(panel));
  }

  it.each([
    ["en los extremos que acepta el formulario", -31.49, -31.5025],
    ["que sin margen quedarían cortados", -31.4925, -31.4998],
  ])("I-452 · dos reportes %s se ven enteros", async (_caso, norte, sur) => {
    const { puntos } = await centros([pin(1, norte), pin(2, sur)]);

    for (const { x, y } of puntos) {
      expect(x).toBeGreaterThanOrEqual(22);
      expect(x).toBeLessThanOrEqual(340 - 22);
      expect(y).toBeGreaterThanOrEqual(22);
      expect(y).toBeLessThanOrEqual(220 - 22);
    }
  });

  it("I-452 · con un solo reporte se centra en él, sin acercarse más que el barrio", async () => {
    const { container, puntos } = await centros([pin(1, -31.4905)]);

    expect(puntos[0].x).toBeCloseTo(170, -1);
    expect(puntos[0].y).toBeCloseTo(110, -1);
    const zooms = [
      ...container.querySelectorAll<HTMLImageElement>("img.leaflet-tile"),
    ].map((mosaico) => Number(new URL(mosaico.src).pathname.split("/")[1]));
    expect(zooms.length).toBeGreaterThan(0);
    expect(Math.max(...zooms)).toBeLessThanOrEqual(BARRIO_ZOOM);
  });

  it("I-459 · la rueda del mouse sobre el mapa no cambia el zoom", async () => {
    const { container } = await centros([pin(1, -31.49), pin(2, -31.5025)]);
    const antes = posiciones(container);

    fireEvent.wheel(container.querySelector(".leaflet-container")!, {
      deltaY: -500,
    });
    // Leaflet junta los giros de la rueda 40 ms antes de hacer zoom.
    await new Promise((listo) => setTimeout(listo, 100));

    expect(posiciones(container)).toEqual(antes);
  });

  it("I-454 · si llega otro reporte, encuadra los dos en el mismo mapa", async () => {
    const { container, rerender } = await centros([pin(1, -31.49)]);
    const panel = container.querySelector(".leaflet-map-pane");

    rerender(<MapaReportes reportes={[pin(1, -31.49), pin(2, -31.5025)]} />);

    expect(container.querySelector(".leaflet-map-pane")).toBe(panel);
    const puntos = posiciones(container);
    expect(puntos).toHaveLength(2);
    for (const { x, y } of puntos) {
      expect(x).toBeGreaterThanOrEqual(22);
      expect(x).toBeLessThanOrEqual(340 - 22);
      expect(y).toBeGreaterThanOrEqual(22);
      expect(y).toBeLessThanOrEqual(220 - 22);
    }
  });
});

describe("MapaReportes · carga (HU-39)", () => {
  it("I-453 · mientras carga reserva 360 px, y el mapa queda aislado", async () => {
    // El import dinámico queda resuelto para el módulo: sin uno nuevo, los
    // tests anteriores ya habrían cargado el mapa.
    vi.resetModules();
    const { default: Mapa } = await import("@/components/clima/MapaReportes");
    const { container } = render(<Mapa reportes={[pin(1, -31.495)]} />);
    const altos = () =>
      [...container.querySelectorAll<HTMLElement>("div")].filter(
        (div) => div.style.height === "360px",
      );

    expect(container.querySelector(".leaflet-container")).toBeNull();
    expect(altos()).toHaveLength(1);

    const mapa = await waitFor(
      () => {
        const elemento = container.querySelector(".leaflet-container");
        expect(elemento).not.toBeNull();
        return elemento!;
      },
      { timeout: 4000 },
    );
    expect(altos()).toEqual([mapa]);
    expect(mapa.closest(".isolate")).not.toBeNull();
  });
});
