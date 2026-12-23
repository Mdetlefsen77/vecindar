// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import L from "leaflet";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PinClima } from "@/components/clima/MapaReportes";
import ReportesClimaLayer from "@/components/map/ReportesClimaLayer";

let map: L.Map;

beforeEach(() => {
  vi.setSystemTime(new Date("2026-12-23T18:00:00-03:00"));
  const contenedor = document.body.appendChild(document.createElement("div"));
  map = L.map(contenedor).setView([-31.3, -64.2], 16);
});

afterEach(() => {
  cleanup();
  map.remove();
  document.body.innerHTML = "";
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

function marcadores() {
  const encontrados: L.Marker[] = [];
  map.eachLayer((capa) => {
    if (capa instanceof L.Marker) encontrados.push(capa);
  });
  return encontrados.map((m) => ({
    punto: [m.getLatLng().lat, m.getLatLng().lng],
    emoji: m.getElement()?.textContent?.trim(),
    title: m.getElement()?.title,
  }));
}

describe("ReportesClimaLayer", () => {
  it("I-435 un marcador por reporte en su punto, con el emoji y el title de su tipo", () => {
    render(
      <ReportesClimaLayer
        map={map}
        reportes={[
          pin({ id: 1, tipo: "GRANIZO", latitud: -31.301, longitud: -64.201 }),
          pin({
            id: 2,
            tipo: "LLUVIA_FUERTE",
            latitud: -31.302,
            longitud: -64.202,
          }),
          pin({
            id: 3,
            tipo: "VIENTO_FUERTE",
            latitud: -31.303,
            longitud: -64.203,
          }),
          pin({
            id: 4,
            tipo: "CALLE_ANEGADA",
            latitud: -31.304,
            longitud: -64.204,
          }),
        ]}
      />,
    );

    expect(marcadores()).toEqual([
      { punto: [-31.301, -64.201], emoji: "🧊", title: "Reporte: Granizo" },
      {
        punto: [-31.302, -64.202],
        emoji: "🌧️",
        title: "Reporte: Lluvia fuerte",
      },
      {
        punto: [-31.303, -64.203],
        emoji: "💨",
        title: "Reporte: Viento fuerte",
      },
      {
        punto: [-31.304, -64.204],
        emoji: "🌊",
        title: "Reporte: Calle anegada",
      },
    ]);
  });

  it("I-436 el clic en un marcador abre el globo de ese reporte, y antes no hay ninguno", () => {
    render(
      <ReportesClimaLayer
        map={map}
        reportes={[
          pin({
            id: 1,
            tipo: "LLUVIA_FUERTE",
            detalle: "Baja mucha agua",
            latitud: -31.301,
            createdAt: new Date("2026-12-23T16:00:00-03:00"),
          }),
          pin({
            id: 2,
            tipo: "GRANIZO",
            detalle: "Piedras chicas",
            latitud: -31.302,
          }),
        ]}
      />,
    );
    const contenedor = map.getContainer();

    expect(contenedor.querySelector(".leaflet-popup")).toBeNull();

    fireEvent.click(contenedor.querySelector('[title="Reporte: Granizo"]')!);

    const globo = contenedor.querySelector(".leaflet-popup-content")!;
    expect(globo.textContent).toContain("🧊");
    expect(globo.textContent).toContain("Granizo");
    expect(globo.textContent).toContain("Piedras chicas");
    expect(globo.textContent).toContain("hace 5 min");
    expect(globo.textContent).not.toMatch(
      /🌧️|Lluvia fuerte|Baja mucha agua|hace 2 h/,
    );
  });

  it.each([
    ["sin detalle", null, [["hace 5 min", ""]]],
    [
      "de 300 caracteres",
      `${"a".repeat(299)}z`,
      [
        [`${"a".repeat(299)}z`, "pre-line"],
        ["hace 5 min", ""],
      ],
    ],
    [
      "de dos líneas",
      "Piedras chicas\nen la plaza",
      [
        ["Piedras chicas\nen la plaza", "pre-line"],
        ["hace 5 min", ""],
      ],
    ],
  ])(
    "I-437 los párrafos del globo con un detalle %s",
    (_, detalle, parrafos) => {
      render(<ReportesClimaLayer map={map} reportes={[pin({ detalle })]} />);
      const contenedor = map.getContainer();

      fireEvent.click(contenedor.querySelector('[title="Reporte: Granizo"]')!);

      expect(
        Array.from(
          contenedor.querySelectorAll<HTMLElement>(".leaflet-popup-content p"),
          (p) => [p.textContent, p.style.whiteSpace],
        ),
      ).toEqual(parrafos);
    },
  );

  it("I-438 al volver a abrir el globo, hace cuánto se calcula de nuevo", () => {
    render(<ReportesClimaLayer map={map} reportes={[pin({})]} />);
    const contenedor = map.getContainer();
    const marcador = contenedor.querySelector('[title="Reporte: Granizo"]')!;
    const globo = () =>
      contenedor.querySelector(".leaflet-popup-content")!.textContent;

    fireEvent.click(marcador);
    expect(globo()).toContain("hace 5 min");
    fireEvent.click(contenedor.querySelector(".leaflet-popup-close-button")!);

    vi.setSystemTime(new Date("2026-12-23T18:10:00-03:00"));
    fireEvent.click(marcador);

    expect(globo()).toContain("hace 15 min");
  });
});
