// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { MapViewMock } = vi.hoisted(() => ({
  MapViewMock: vi.fn<(props: Record<string, unknown>) => null>(() => null),
}));
// El único `dynamic` de MapaCliente es MapView.
vi.mock("next/dynamic", () => ({ default: () => MapViewMock }));

import MapaCliente from "@/app/(dashboard)/mapa/MapaCliente";
import type { PinClima } from "@/components/clima/MapaReportes";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, json: async () => [] }),
  );
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const REPORTES: PinClima[] = [
  {
    id: 1,
    tipo: "GRANIZO",
    detalle: "Piedras chicas",
    imagenes: [],
    latitud: -31.493,
    longitud: -64.152,
    createdAt: new Date("2026-12-23T20:55:00Z"),
  },
  {
    id: 2,
    tipo: "CALLE_ANEGADA",
    detalle: null,
    imagenes: [],
    latitud: -31.498,
    longitud: -64.148,
    createdAt: new Date("2026-12-23T19:00:00Z"),
  },
];

async function abrir({
  verSos = false,
  soloOficios = false,
  reportes = [] as PinClima[],
} = {}) {
  render(
    <MapaCliente
      miLote={null}
      oficios={[]}
      reportes={reportes}
      soloOficios={soloOficios}
      oficiosDe={null}
      rubro={null}
      verSos={verSos}
      detalleLotes={false}
    />,
  );
  await waitFor(() => expect(screen.queryByText("Cargando datos…")).toBeNull());
}

function boton(capa: string) {
  return within(screen.getByLabelText("Qué mostrar")).queryByRole("button", {
    name: capa,
  });
}

/** `aria-pressed` de cada botón de capa; `null` si el botón no está. */
function botones() {
  const pulsado = (capa: string) =>
    boton(capa)?.getAttribute("aria-pressed") ?? null;
  return {
    manzanas: pulsado("Manzanas"),
    incidentes: pulsado("Incidentes"),
    servicios: pulsado("Servicios"),
    alertas: pulsado("Alertas SOS"),
  };
}

/** Las capas que recibió `MapView` en su último dibujo. */
function enElMapa() {
  const props = MapViewMock.mock.lastCall![0];
  return {
    manzanas: props.showManzanas,
    incidentes: props.showIncidentes,
    servicios: props.showOficios,
    alertas: props.showAlertas,
  };
}

describe("MapaCliente · capas", () => {
  it.each([
    {
      caso: "vecino",
      verSos: false,
      soloOficios: false,
      pulsados: ["true", "true", "true", null],
      mapa: [true, true, true, false],
    },
    {
      caso: "con SOS",
      verSos: true,
      soloOficios: false,
      pulsados: ["true", "true", "true", "true"],
      mapa: [true, true, true, true],
    },
    {
      caso: "desde Oficios",
      verSos: false,
      soloOficios: true,
      pulsados: ["true", "false", "true", null],
      mapa: [true, false, true, false],
    },
    {
      caso: "con SOS y desde Oficios",
      verSos: true,
      soloOficios: true,
      pulsados: ["true", "false", "true", "false"],
      mapa: [true, false, true, false],
    },
  ])("I-445: capas al montar, $caso", async (fila) => {
    await abrir(fila);

    expect(Object.values(botones())).toEqual(fila.pulsados);
    expect(Object.values(enElMapa())).toEqual(fila.mapa);
  });

  it("I-446: tocar Incidentes lo apaga y lo vuelve a encender, sin cambiar las otras capas", async () => {
    await abrir({ verSos: true });
    const leyenda = () => screen.queryByText(/^Incidentes: 0$/);

    fireEvent.click(boton("Incidentes")!);

    expect(botones()).toEqual({
      manzanas: "true",
      incidentes: "false",
      servicios: "true",
      alertas: "true",
    });
    expect(enElMapa()).toEqual({
      manzanas: true,
      incidentes: false,
      servicios: true,
      alertas: true,
    });
    expect(leyenda()).toBeNull();

    fireEvent.click(boton("Incidentes")!);

    expect(botones()).toEqual({
      manzanas: "true",
      incidentes: "true",
      servicios: "true",
      alertas: "true",
    });
    expect(enElMapa()).toEqual({
      manzanas: true,
      incidentes: true,
      servicios: true,
      alertas: true,
    });
    expect(leyenda()).not.toBeNull();
  });
});

describe("MapaCliente · capa Clima", () => {
  /** La capa de clima que recibió `MapView` en su último dibujo. */
  function climaEnElMapa() {
    const props = MapViewMock.mock.lastCall![0];
    return { visible: props.showClima, reportes: props.reportes };
  }

  it.each([
    { caso: "vecino", verSos: false, soloOficios: false, encendida: true },
    { caso: "con SOS", verSos: true, soloOficios: false, encendida: true },
    {
      caso: "desde Oficios",
      verSos: false,
      soloOficios: true,
      encendida: false,
    },
  ])("I-448: el botón Clima y su capa al montar, $caso", async (fila) => {
    await abrir({ ...fila, reportes: REPORTES });

    expect(boton("Clima")).not.toBeNull();
    expect(boton("Servicios")!.nextElementSibling).toBe(boton("Clima"));
    expect(boton("Clima")!.getAttribute("aria-pressed")).toBe(
      String(fila.encendida),
    );
    expect(
      boton("Clima")!.className.includes(
        "bg-sky-50 border-sky-500 text-sky-800",
      ),
    ).toBe(fila.encendida);
    expect(climaEnElMapa()).toEqual({
      visible: fila.encendida,
      reportes: REPORTES,
    });
  });

  it("I-448: tocar Clima apaga la capa y la vuelve a encender", async () => {
    await abrir({ reportes: REPORTES });

    fireEvent.click(boton("Clima")!);

    expect(boton("Clima")!.getAttribute("aria-pressed")).toBe("false");
    expect(climaEnElMapa().visible).toBe(false);

    fireEvent.click(boton("Clima")!);

    expect(boton("Clima")!.getAttribute("aria-pressed")).toBe("true");
    expect(climaEnElMapa().visible).toBe(true);
  });

  it.each([
    { cuantos: "dos reportes", reportes: REPORTES, linea: "2" },
    { cuantos: "ningún reporte", reportes: [], linea: "0" },
  ])(
    "I-449: la leyenda cuenta los reportes con la capa encendida, con $cuantos",
    async ({ reportes, linea }) => {
      await abrir({ reportes });
      const leyenda = () =>
        screen
          .queryAllByRole("listitem")
          .map((li) => li.textContent)
          .filter((texto) => texto.includes("Reportes de clima"));

      expect(leyenda()).toEqual([
        `Reportes de clima: ${linea} · últimas 24 horas`,
      ]);

      fireEvent.click(boton("Clima")!);

      expect(leyenda()).toEqual([]);
    },
  );
});
