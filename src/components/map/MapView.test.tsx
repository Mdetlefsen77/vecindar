// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PinClima } from "@/components/clima/MapaReportes";
import MapView from "@/components/map/MapView";

beforeEach(() => {
  vi.setSystemTime(new Date("2026-12-23T18:00:00-03:00"));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function pin(datos: Partial<PinClima>): PinClima {
  return {
    id: 1,
    tipo: "GRANIZO",
    detalle: null,
    imagenes: [],
    latitud: -31.3,
    longitud: -64.2,
    createdAt: new Date("2026-12-23T17:55:00-03:00"),
    ...datos,
  };
}

describe("MapView", () => {
  it("I-450 la capa de clima pone un marcador por reporte y se apaga y se enciende", () => {
    const reportes = [
      pin({ id: 1 }),
      pin({ id: 2, tipo: "CALLE_ANEGADA", latitud: -31.302 }),
    ];
    const { container, rerender } = render(
      <MapView showClima reportes={reportes} />,
    );
    const marcadores = () =>
      Array.from(
        container.querySelectorAll<HTMLElement>('[title^="Reporte: "]'),
        (m) => m.title,
      );
    const dos = ["Reporte: Granizo", "Reporte: Calle anegada"];

    expect(marcadores()).toEqual(dos);

    rerender(<MapView showClima={false} reportes={reportes} />);
    expect(marcadores()).toEqual([]);

    rerender(<MapView showClima reportes={reportes} />);
    expect(marcadores()).toEqual(dos);
  });
});
