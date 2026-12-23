// @vitest-environment jsdom
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import MapaReportes, { type PinClima } from "@/components/clima/MapaReportes";

afterEach(cleanup);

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
});
