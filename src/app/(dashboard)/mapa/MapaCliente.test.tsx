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

async function abrir({ verSos = false, soloOficios = false } = {}) {
  render(
    <MapaCliente
      miLote={null}
      oficios={[]}
      reportes={[]}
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
