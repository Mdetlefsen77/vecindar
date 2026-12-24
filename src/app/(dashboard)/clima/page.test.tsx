import { use } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "u1" } }),
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

const { cartel } = vi.hoisted(() => ({ cartel: { suspendido: false } }));

vi.mock("@/components/clima/AlertaSmn", () => ({
  AlertaSmn: () => {
    if (cartel.suspendido) use(new Promise(() => {}));
    return <p>MARCA-CARTEL</p>;
  },
}));

const { mapa } = vi.hoisted(() => ({ mapa: { props: [] as unknown[] } }));

vi.mock("@/components/clima/MapaReportes", () => ({
  default: (props: unknown) => {
    mapa.props.push(props);
    return <p>MARCA-MAPA</p>;
  },
}));

vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    usuario: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ verificado: true, pruebaHasta: null }),
    },
    reporteClima: { findMany: vi.fn().mockResolvedValue([]) },
  },
}));

import { prisma } from "@/lib/prisma/client";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import ClimaPage from "@/app/(dashboard)/clima/page";
import { climaFuerte } from "@/lib/clima";

afterEach(() => {
  cartel.suspendido = false;
  mapa.props = [];
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const DIAS = {
  time: [
    "2026-11-04",
    "2026-11-05",
    "2026-11-06",
    "2026-11-07",
    "2026-11-08",
    "2026-11-09",
    "2026-11-10",
  ],
  weather_code: [0, 2, 3, 61, 1, 45, 80],
  temperature_2m_max: [31.4, 25.2, 26.6, 22.1, 28.3, 29.7, 24.8],
  temperature_2m_min: [17.4, 15.2, 16.1, 14.3, 13.9, 17.6, 12.2],
  precipitation_probability_max: [0, 10, 30, 80, 5, 15, 55],
};

// JSON.stringify convierte Infinity en null: se arma el texto con 1e999 literal
const INF = "__INF__";

function respuestaOpenMeteo(
  cambios: Record<string, unknown[]> = {},
  status = 200,
) {
  const texto = JSON.stringify({ daily: { ...DIAS, ...cambios } }).replace(
    `"${INF}"`,
    "1e999",
  );
  return new Response(texto, { status });
}

function esperarError(html: string) {
  expect(html).toContain("No pudimos traer el pronóstico, probá más tarde");
  expect(html).toMatch(/<a [^>]*href="\/inicio"[^>]*>Volver al inicio<\/a>/);
  expect(html).not.toContain("Mañana");
}

describe("/clima", () => {
  it("I-365 con 7 días muestra mañana y los 5 siguientes, 6 filas y sin hoy", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuestaOpenMeteo()));

    const html = renderToStaticMarkup(await ClimaPage());

    const lista = html.slice(html.indexOf("<ul"));
    const filas = lista.match(/<li [\s\S]*?<\/li>/g) ?? [];
    expect(filas).toHaveLength(6);
    [
      "Mañana",
      "Viernes 6",
      "Sábado 7",
      "Domingo 8",
      "Lunes 9",
      "Martes 10",
    ].forEach((nombre, i) => expect(filas[i]).toContain(nombre));
    expect(html.indexOf("Datos: Open-Meteo")).toBeGreaterThan(
      html.indexOf("Martes 10"),
    );
    expect(html).toContain("⛅");
    expect(html).toContain("Parcialmente nublado");
    expect(html).toContain("☁️");
    expect(html).toContain("Nublado");
    expect(html).toContain("🌧️");
    expect(html).toContain("Lluvia");
    expect(html).toContain("Máx 25°C");
    expect(html).toContain("Mín 15°C");
    expect(html).toContain("Lluvia 10%");
    expect(lista).not.toContain("Miércoles 4");
    expect(html).not.toContain("Jueves 5");
    expect(lista).not.toContain("31°C");
    expect(lista).not.toContain("Despejado");
    expect(html).not.toContain("red-");
  });

  it("I-368 cada día dice sus milímetros de lluvia, con coma, redondeados y Sin lluvia si da 0", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        respuestaOpenMeteo({
          precipitation_probability_max: [0, 68, 4, 80, 5, 15, 55],
          precipitation_sum: [0, 19.8, 0, 2.46, 0.04, 0.05, 12],
        }),
      ),
    );

    const html = renderToStaticMarkup(await ClimaPage());

    const lista = html.slice(html.indexOf("<ul"));
    const filas = lista.match(/<li [\s\S]*?<\/li>/g) ?? [];
    expect(filas).toHaveLength(6);
    expect(filas[0]).toContain("Lluvia 68% · 19,8 mm");
    expect(filas[1]).toContain("Lluvia 4% · Sin lluvia");
    expect(filas[2]).toContain("2,5 mm");
    expect(filas[3]).toContain("Sin lluvia");
    expect(filas[4]).toContain("0,1 mm");
    expect(filas[5]).toContain("12 mm");
    expect(filas[5]).not.toContain("12,0");
  });

  it("I-369 cada día dice su viento y sus ráfagas, redondeados", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        respuestaOpenMeteo({
          wind_speed_10m_max: [0, 13.7, 22.4, 8.2, 30.5, 5.1, 40.9],
          wind_gusts_10m_max: [0, 26.6, 46.5, 15.3, 61.2, 9.8, 70.4],
        }),
      ),
    );

    const html = renderToStaticMarkup(await ClimaPage());

    const lista = html.slice(html.indexOf("<ul"));
    const filas = lista.match(/<li [\s\S]*?<\/li>/g) ?? [];
    expect(filas).toHaveLength(6);
    expect(filas[0]).toContain("Viento 14 km/h · Ráfagas 27 km/h");
    expect(filas[1]).toContain("Viento 22 km/h · Ráfagas 47 km/h");
    expect(filas[2]).toContain("Viento 8 km/h · Ráfagas 15 km/h");
    expect(filas[3]).toContain("Viento 31 km/h · Ráfagas 61 km/h");
    expect(filas[4]).toContain("Viento 5 km/h · Ráfagas 10 km/h");
    expect(filas[5]).toContain("Viento 41 km/h · Ráfagas 70 km/h");
  });

  it("I-370 cada fila tiene tres párrafos tras el cielo: temperaturas, lluvia y viento, con sus clases", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        respuestaOpenMeteo({
          precipitation_sum: [0, 19.8, 0, 8.2, 30.5, 5.1, 40.9],
          wind_speed_10m_max: [0, 13.7, 22.4, 8.2, 30.5, 5.1, 40.9],
          wind_gusts_10m_max: [0, 26.6, 46.5, 15.3, 61.2, 9.8, 70.4],
        }),
      ),
    );

    const html = renderToStaticMarkup(await ClimaPage());

    const lista = html.slice(html.indexOf("<ul"));
    const filas = lista.match(/<li [\s\S]*?<\/li>/g) ?? [];
    expect(filas).toHaveLength(6);
    const base = "text-base text-white/90 leading-snug tabular-nums";
    for (const fila of filas) {
      const parrafos = [...fila.matchAll(/<p class="([^"]*)">([^<]*)<\/p>/g)];
      const ultimos = parrafos.slice(-3);
      expect(ultimos).toHaveLength(3);
      expect(ultimos[0][1]).toBe(
        `${base.replace("leading-snug", "leading-snug mt-1")}`,
      );
      expect(ultimos[1][1]).toBe(base);
      expect(ultimos[2][1]).toBe(base);
      expect(ultimos[0][2]).toMatch(/^Máx \d+°C · Mín \d+°C$/);
      expect(ultimos[1][2]).toMatch(/^Lluvia /);
      expect(ultimos[2][2]).toMatch(/^Viento \d+ km\/h · Ráfagas \d+ km\/h$/);
    }
  });

  describe("I-371 un dato de lluvia o viento que falta no se muestra", () => {
    const COMPLETO = {
      precipitation_probability_max: [0, 68, 4, 80, 5, 15, 55],
      precipitation_sum: [0, 19.8, 0, 2.46, 0.04, 0.05, 12],
      wind_speed_10m_max: [0, 13.7, 22.4, 8.2, 30.5, 5.1, 40.9],
      wind_gusts_10m_max: [0, 26.6, 46.5, 15.3, 61.2, 9.8, 70.4],
    } as Record<string, unknown[] | undefined>;

    // el día a romper es daily[3] (filas[2]); filas[0] (daily[1]) queda completa
    async function filas(cambios: Record<string, unknown>) {
      const completo: Record<string, unknown> = { ...COMPLETO };
      for (const [serie, valores] of Object.entries(cambios)) {
        const base = COMPLETO[serie];
        completo[serie] =
          valores === undefined
            ? undefined
            : base?.map((v, i) => (i === 3 ? valores : v));
      }
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            respuestaOpenMeteo(completo as Record<string, unknown[]>),
          ),
      );
      const html = renderToStaticMarkup(await ClimaPage());
      const lista = html.slice(html.indexOf("<ul"));
      const f = lista.match(/<li [\s\S]*?<\/li>/g) ?? [];
      expect(f).toHaveLength(6);
      for (const fila of f) {
        expect(fila).not.toContain("undefined");
        expect(fila).not.toContain("NaN");
        expect(fila).not.toContain("null");
      }
      // el otro día conserva sus líneas completas
      expect(f[0]).toContain(">Lluvia 68% · 19,8 mm</p>");
      expect(f[0]).toContain(">Viento 14 km/h · Ráfagas 27 km/h</p>");
      return f;
    }

    function parrafos(fila = "") {
      return [...fila.matchAll(/<p class="[^"]*">([^<]*)<\/p>/g)].map(
        (m) => m[1],
      );
    }

    it.each([
      ["null", null],
      ["texto", "x"],
      ["infinito", INF],
    ])(
      "precipitation_sum en %s: la lluvia queda con el porcentaje solo",
      async (_n, malo) => {
        const f = await filas({ precipitation_sum: malo });
        const p = parrafos(f[2]);
        expect(p).toContain("Lluvia 80%");
        expect(f[2]).not.toContain(" mm");
        expect(f[2]).not.toContain("Sin lluvia");
        expect(f[2]).not.toContain("Lluvia 80% ·");
        expect(p).toContain("Máx 22°C · Mín 14°C");
        expect(p).toContain("Viento 8 km/h · Ráfagas 15 km/h");
      },
    );

    it("sin porcentaje y con 19,8 mm: Lluvia 19,8 mm", async () => {
      const completo = {
        ...COMPLETO,
        precipitation_sum: [0, 19.8, 0, 19.8, 0, 0, 0],
      };
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          respuestaOpenMeteo({
            ...(completo as Record<string, unknown[]>),
            precipitation_probability_max: [0, 68, 4, null, 5, 15, 55],
          }),
        ),
      );
      const html = renderToStaticMarkup(await ClimaPage());
      const f =
        html.slice(html.indexOf("<ul")).match(/<li [\s\S]*?<\/li>/g) ?? [];
      expect(parrafos(f[2])).toContain("Lluvia 19,8 mm");
      expect(f[2]).not.toContain("null");
      expect(parrafos(f[2])).toContain("Máx 22°C · Mín 14°C");
      expect(parrafos(f[2])).toContain("Viento 8 km/h · Ráfagas 15 km/h");
      expect(parrafos(f[0])).toContain("Lluvia 68% · 19,8 mm");
    });

    it("sin porcentaje y con 0 mm: Sin lluvia", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          respuestaOpenMeteo({
            ...(COMPLETO as Record<string, unknown[]>),
            precipitation_sum: [0, 19.8, 0, 0, 0, 0, 0],
            precipitation_probability_max: [0, 68, 4, null, 5, 15, 55],
          }),
        ),
      );
      const html = renderToStaticMarkup(await ClimaPage());
      const f =
        html.slice(html.indexOf("<ul")).match(/<li [\s\S]*?<\/li>/g) ?? [];
      expect(parrafos(f[2])).toContain("Sin lluvia");
      expect(parrafos(f[2])).toContain("Viento 8 km/h · Ráfagas 15 km/h");
    });

    it("las dos de lluvia en null: ese día sin línea de lluvia ni párrafo vacío", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          respuestaOpenMeteo({
            ...(COMPLETO as Record<string, unknown[]>),
            precipitation_sum: [0, 19.8, 0, null, 0.04, 0.05, 12],
            precipitation_probability_max: [0, 68, 4, null, 5, 15, 55],
          }),
        ),
      );
      const html = renderToStaticMarkup(await ClimaPage());
      const f =
        html.slice(html.indexOf("<ul")).match(/<li [\s\S]*?<\/li>/g) ?? [];
      const p = parrafos(f[2]);
      expect(p.some((t) => t.startsWith("Lluvia ") || t.includes("mm"))).toBe(
        false,
      );
      expect(p).not.toContain("");
      expect(p).toContain("Máx 22°C · Mín 14°C");
      expect(p).toContain("Viento 8 km/h · Ráfagas 15 km/h");
      expect(parrafos(f[0])).toContain("Lluvia 68% · 19,8 mm");
    });

    it.each([
      ["null", null],
      ["texto", "x"],
      ["infinito", INF],
    ])("wind_speed_10m_max en %s: solo Ráfagas", async (_n, malo) => {
      const f = await filas({ wind_speed_10m_max: malo });
      const p = parrafos(f[2]);
      expect(p).toContain("Ráfagas 15 km/h");
      expect(f[2]).not.toContain("Viento");
      expect(p).toContain("Lluvia 80% · 2,5 mm");
      expect(p).toContain("Máx 22°C · Mín 14°C");
    });

    it.each([
      ["null", null],
      ["texto", "x"],
      ["infinito", INF],
    ])("wind_gusts_10m_max en %s: solo Viento", async (_n, malo) => {
      const f = await filas({ wind_gusts_10m_max: malo });
      const p = parrafos(f[2]);
      expect(p).toContain("Viento 8 km/h");
      expect(f[2]).not.toContain("Ráfagas");
      expect(f[2]).not.toContain("Viento 8 km/h ·");
      expect(p).toContain("Lluvia 80% · 2,5 mm");
      expect(p).toContain("Máx 22°C · Mín 14°C");
    });

    it("las dos de viento en null: ese día sin línea de viento", async () => {
      const f = await filas({
        wind_speed_10m_max: null,
        wind_gusts_10m_max: null,
      });
      const p = parrafos(f[2]);
      expect(f[2]).not.toContain("Viento");
      expect(f[2]).not.toContain("Ráfagas");
      expect(p).not.toContain("");
      expect(p).toContain("Lluvia 80% · 2,5 mm");
      expect(p).toContain("Máx 22°C · Mín 14°C");
    });

    it("precipitation_sum y wind_speed_10m_max enteras ausentes: los 6 días sin milímetros ni Viento", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          respuestaOpenMeteo({
            precipitation_probability_max:
              COMPLETO.precipitation_probability_max!,
            precipitation_sum: undefined,
            wind_speed_10m_max: undefined,
            wind_gusts_10m_max: COMPLETO.wind_gusts_10m_max!,
          } as unknown as Record<string, unknown[]>),
        ),
      );
      const html = renderToStaticMarkup(await ClimaPage());
      const f =
        html.slice(html.indexOf("<ul")).match(/<li [\s\S]*?<\/li>/g) ?? [];
      expect(f).toHaveLength(6);
      for (const fila of f) {
        expect(fila).not.toContain(" mm");
        expect(fila).not.toContain("Sin lluvia");
        expect(fila).not.toContain("Viento");
        expect(fila).not.toContain("undefined");
        expect(fila).not.toContain("NaN");
        expect(fila).toMatch(/Lluvia \d+%<\/p>/);
        expect(fila).toMatch(/Ráfagas \d+ km\/h<\/p>/);
        expect(fila).toMatch(/Máx \d+°C · Mín \d+°C/);
      }
    });
  });

  it("I-346 el bloque Ahora muestra temperatura, cielo, sensación, humedad, viento con dirección y ráfagas, con el fondo del cielo actual", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            current: {
              temperature_2m: 19.1,
              apparent_temperature: 23.6,
              relative_humidity_2m: 86,
              wind_speed_10m: 12.4,
              wind_gusts_10m: 30.6,
              wind_direction_10m: 270,
              weather_code: 95,
            },
            daily: { ...DIAS, weather_code: [0, 2, 3, 61] },
          }),
        ),
      ),
    );

    const html = renderToStaticMarkup(await ClimaPage());

    const tarjeta = html.match(
      /<section[^>]*from-indigo-800 to-slate-900[^>]*>.*?<\/section>/s,
    );
    expect(tarjeta).not.toBeNull();
    const ahora = tarjeta![0].replace(/<[^>]+>/g, " ");
    expect(ahora).toContain("Ahora");
    expect(ahora).toContain("19°C");
    expect(ahora).toContain("Tormenta");
    expect(ahora).toContain("Sensación 24°C");
    expect(ahora).toContain("Humedad 86%");
    expect(ahora).toContain("Viento 12 km/h del oeste");
    expect(ahora).toContain("Ráfagas 31 km/h");
  });

  it.each([
    [95, "⛈️"],
    [0, "☀️"],
    [999, null],
  ])(
    "I-362 la tarjeta Ahora muestra el ícono del cielo actual con aria-hidden: código %s → %s",
    async (codigo, icono) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              current: { temperature_2m: 19.1, weather_code: codigo },
              daily: { ...DIAS, weather_code: [61, 2, 3, 61] },
            }),
          ),
        ),
      );

      const html = renderToStaticMarkup(await ClimaPage());

      const tarjeta = html.match(
        /<section[^>]*>(?:(?!<\/section>).)*<h2[^>]*>Ahora<\/h2>.*?<\/section>/s,
      );
      expect(tarjeta).not.toBeNull();
      if (icono === null) {
        expect(tarjeta![0]).not.toContain("aria-hidden");
      } else {
        expect(tarjeta![0]).toMatch(
          new RegExp(`<span[^>]*aria-hidden="true"[^>]*>${icono}</span>`),
        );
      }
    },
  );

  const CURRENT_NULO = {
    temperature_2m: null,
    apparent_temperature: null,
    relative_humidity_2m: null,
    wind_speed_10m: null,
    wind_gusts_10m: null,
    wind_direction_10m: null,
    weather_code: null,
  };

  it.each([
    ["weather_code", 95, "Tormenta"],
    ["temperature_2m", 19, "19°C"],
    ["apparent_temperature", 24, "Sensación 24°C"],
    ["relative_humidity_2m", 86, "Humedad 86%"],
    ["wind_speed_10m", 12, "Viento 12 km/h"],
    ["wind_gusts_10m", 40, "Ráfagas 40 km/h"],
    ["wind_direction_10m", 90, null],
  ])(
    "I-363 con un solo dato válido en current (%s = %s), Ahora sale solo si es un dato que se muestra",
    async (campo, valor, texto) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              current: { ...CURRENT_NULO, [campo]: valor },
              daily: DIAS,
            }),
          ),
        ),
      );

      const html = renderToStaticMarkup(await ClimaPage());

      if (texto === null) {
        expect(html).not.toContain(">Ahora<");
      } else {
        const tarjeta = html.match(
          /<section[^>]*>(?:(?!<\/section>).)*<h2[^>]*>Ahora<\/h2>.*?<\/section>/s,
        );
        expect(tarjeta).not.toBeNull();
        expect(tarjeta![0].replace(/<[^>]+>/g, " ")).toContain(texto);
      }
    },
  );

  it.each([
    [90, "Viento 12 km/h del este"],
    [0, "Viento 12 km/h del norte"],
  ])(
    "I-356 la dirección del viento sale de los grados: %s → %s",
    async (grados, esperado) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              current: {
                temperature_2m: 19.1,
                wind_speed_10m: 12.4,
                wind_direction_10m: grados,
                weather_code: 0,
              },
              daily: { ...DIAS },
            }),
          ),
        ),
      );

      const html = renderToStaticMarkup(await ClimaPage());

      expect(html.replace(/<[^>]+>/g, " ")).toContain(esperado);
    },
  );

  it.each([
    [3, "UV 3 · moderado"],
    [0, "UV 0 · bajo"],
  ])(
    "I-357 el UV de Hoy con uv_index_max[0] %s dice %s",
    async (uv, esperado) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              daily: { ...DIAS, uv_index_max: [uv, 4, 5, 6] },
            }),
          ),
        ),
      );

      const html = renderToStaticMarkup(await ClimaPage());

      expect(html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).toContain(
        esperado,
      );
    },
  );

  it("I-358 la lluvia de Hoy no suma horas futuras: 0,4 + 2 hasta las 13:45 es 2,4 mm", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            current: { time: "2026-11-04T13:45" },
            hourly: {
              time: [
                "2026-11-04T01:00",
                "2026-11-04T13:00",
                "2026-11-04T14:00",
              ],
              precipitation: [0.4, 2, 5],
            },
            daily: DIAS,
          }),
        ),
      ),
    );

    const html = renderToStaticMarkup(await ClimaPage());

    expect(html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).toContain(
      "Lluvia caída 2,4 mm",
    );
  });

  it("I-364 una lluvia pasada que suma 0,04 mm dice No llovió", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            current: { time: "2026-11-04T13:45" },
            hourly: {
              time: ["2026-11-04T01:00"],
              precipitation: [0.04],
            },
            daily: DIAS,
          }),
        ),
      ),
    );

    const html = renderToStaticMarkup(await ClimaPage());

    expect(html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).toContain(
      "Lluvia caída No llovió",
    );
  });

  it("I-351 los h2 son Reportes del barrio, Ahora, Hoy y Próximos días en ese orden, Mañana va después y la bajada vieja no está", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            current: {
              temperature_2m: 19.1,
              apparent_temperature: 23.6,
              relative_humidity_2m: 86,
              wind_speed_10m: 12.4,
              wind_gusts_10m: 30.6,
              wind_direction_10m: 270,
              weather_code: 95,
            },
            hourly: {
              time: ["2026-11-04T01:00"],
              precipitation: [0.4],
            },
            daily: {
              ...DIAS,
              uv_index_max: [9.5, 4, 5, 6],
              sunrise: ["2026-11-04T06:04", "", "", ""],
              sunset: ["2026-11-04T20:13", "", "", ""],
            },
          }),
        ),
      ),
    );

    const html = renderToStaticMarkup(await ClimaPage());

    const titulos = [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map(
      (m) => m[1],
    );
    expect(titulos).toEqual([
      "Reportes del barrio",
      "Ahora",
      "Hoy",
      "Próximos días",
    ]);
    expect(html.indexOf("Mañana")).toBeGreaterThan(
      html.indexOf("Próximos días"),
    );
    expect(html).not.toContain("Los próximos 3 días en el barrio");
  });

  it("I-348 el bloque Hoy muestra máxima, mínima, lluvia caída, UV y sol de daily[0], en pares rótulo/valor con sus clases", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            current: { time: "2026-11-04T13:45" },
            hourly: {
              time: ["2026-11-04T01:00", "2026-11-04T13:00"],
              precipitation: [0.4, 2],
            },
            daily: {
              ...DIAS,
              temperature_2m_max: [31.6, 25.2, 26.6, 22.1],
              uv_index_max: [9.5, 4, 5, 6],
              sunrise: [
                "2026-11-04T06:04",
                "2026-11-05T06:05",
                "2026-11-06T06:06",
                "2026-11-07T06:07",
              ],
              sunset: [
                "2026-11-04T20:13",
                "2026-11-05T20:14",
                "2026-11-06T20:15",
                "2026-11-07T20:16",
              ],
            },
          }),
        ),
      ),
    );

    const html = renderToStaticMarkup(await ClimaPage());

    const tarjeta = html.match(
      /<section[^>]*>(?:(?!<section).)*?<h2[^>]*>Hoy<\/h2>.*?<\/section>/s,
    );
    expect(tarjeta).not.toBeNull();
    const hoy = tarjeta![0];
    const texto = hoy.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    const pares: [string, string][] = [
      ["Máxima", "32°C"],
      ["Mínima", "17°C"],
      ["Lluvia caída", "2,4 mm"],
      ["UV", "10 · muy alto"],
      ["Sale el sol", "06:04"],
      ["Se pone el sol", "20:13"],
    ];
    for (const [rotulo, valor] of pares) {
      expect(texto).toContain(`${rotulo} ${valor}`);
      expect(hoy).toMatch(
        new RegExp(`<[^>]*class="text-base text-gray-600"[^>]*>${rotulo}<`),
      );
      expect(hoy).toMatch(
        new RegExp(
          `<[^>]*class="text-lg font-semibold text-gray-900"[^>]*>${valor}<`,
        ),
      );
    }
  });

  it.each([
    [[0, 0], "No llovió"],
    [[0.4, 0], "0,4 mm"],
    [[12.04, 0], "12 mm"],
    [[0.1, 0.7], "0,8 mm"],
  ])(
    "I-349 la lluvia caída de Hoy con horas %j dice %s",
    async (horas, esperado) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              current: { time: "2026-11-04T13:45" },
              hourly: {
                time: ["2026-11-04T01:00", "2026-11-04T13:00"],
                precipitation: horas,
              },
              daily: {
                ...DIAS,
                uv_index_max: [9.5, 4, 5, 6],
                sunrise: ["2026-11-04T06:04", "", "", ""],
                sunset: ["2026-11-04T20:13", "", "", ""],
              },
            }),
          ),
        ),
      );

      const html = renderToStaticMarkup(await ClimaPage());

      const hoy = html.match(
        /<section[^>]*>(?:(?!<section).)*?<h2[^>]*>Hoy<\/h2>.*?<\/section>/s,
      )![0];
      const texto = hoy.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      expect(texto).toContain(`Lluvia caída ${esperado} `);
    },
  );

  describe("I-347 la consulta pide los parámetros de current, hourly y daily", () => {
    const filas: [string, string, string][] = [
      ["current", "temperature_2m", "temperature_2m"],
      ["current", "apparent_temperature", "apparent_temperature"],
      ["current", "relative_humidity_2m", "relative_humidity_2m"],
      ["current", "wind_speed_10m", "wind_speed_10m"],
      ["current", "wind_gusts_10m", "wind_gusts_10m"],
      ["current", "wind_direction_10m", "wind_direction_10m"],
      ["current", "weather_code", "weather_code"],
      ["hourly", "precipitation", "precipitation"],
      ["daily", "weather_code", "weather_code"],
      ["daily", "temperature_2m_max", "temperature_2m_max"],
      ["daily", "temperature_2m_min", "temperature_2m_min"],
      [
        "daily",
        "precipitation_probability_max",
        "precipitation_probability_max",
      ],
      ["daily", "precipitation_sum", "precipitation_sum"],
      ["daily", "wind_speed_10m_max", "wind_speed_10m_max"],
      ["daily", "wind_gusts_10m_max", "wind_gusts_10m_max"],
      ["daily", "uv_index_max", "uv_index_max"],
      ["daily", "sunrise", "sunrise"],
      ["daily", "sunset", "sunset"],
    ];

    it.each(filas)("%s pide %s", async (grupo, parametro) => {
      const fetchMock = vi.fn().mockResolvedValue(respuestaOpenMeteo());
      vi.stubGlobal("fetch", fetchMock);

      await ClimaPage();

      const url = new URL(String(fetchMock.mock.calls[0][0]));
      expect(url.searchParams.get(grupo)?.split(",")).toContain(parametro);
    });

    it("coordenadas, 7 días, zona de Córdoba y revalidate 1800 no cambian", async () => {
      const fetchMock = vi.fn().mockResolvedValue(respuestaOpenMeteo());
      vi.stubGlobal("fetch", fetchMock);

      await ClimaPage();

      const url = new URL(String(fetchMock.mock.calls[0][0]));
      expect(url.searchParams.get("latitude")).toBe("-31.495963");
      expect(url.searchParams.get("longitude")).toBe("-64.277734");
      expect(url.searchParams.get("forecast_days")).toBe("7");
      expect(url.searchParams.get("timezone")).toBe(
        "America/Argentina/Cordoba",
      );
      expect(fetchMock.mock.calls[0][1].next.revalidate).toBe(1800);
    });
  });

  it.each([
    ["tormenta hoy", { weather_code: [95, 0, 0, 0] }, "Tormenta hoy"],
    ["granizo mañana", { weather_code: [0, 96, 0, 0] }, "Granizo mañana"],
    [
      "ráfagas de 65 hoy",
      { wind_gusts_10m_max: [65, 10, 10, 10] },
      "Viento fuerte hoy",
    ],
  ])(
    "I-350 con %s el aviso dice el título, con el aspecto del inicio y antes de Ahora",
    async (_caso, cambios, titulo) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              current: { temperature_2m: 20, weather_code: 0 },
              daily: { ...DIAS, weather_code: [0, 0, 0, 0], ...cambios },
            }),
          ),
        ),
      );

      const html = renderToStaticMarkup(await ClimaPage());

      const aviso = html.match(/<div[^>]*role="status"[^>]*>.*?<\/div>/s);
      expect(aviso).not.toBeNull();
      expect(aviso![0]).toContain(
        "border-amber-300 bg-amber-50 text-amber-900",
      );
      expect(aviso![0]).toContain(titulo);
      const consejo = climaFuerte({ ...DIAS, ...cambios })!.consejo;
      expect(aviso![0]).toContain(consejo);
      expect(html.indexOf('role="status"')).toBeLessThan(html.indexOf("Ahora"));
    },
  );

  it.each([
    ["tormenta", { weather_code: [95, 0, 0, 0] }, "Entrá las cosas de afuera"],
    ["granizo", { weather_code: [96, 0, 0, 0] }, "Guardá el auto bajo techo"],
    [
      "viento fuerte",
      { wind_gusts_10m_max: [65, 10, 10, 10] },
      "Asegurá lo que se pueda volar",
    ],
  ])("I-361 con %s el aviso aconseja: %s", async (_caso, cambios, consejo) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            current: { temperature_2m: 20, weather_code: 0 },
            daily: { ...DIAS, weather_code: [0, 0, 0, 0], ...cambios },
          }),
        ),
      ),
    );

    const html = renderToStaticMarkup(await ClimaPage());

    const aviso = html.match(/<div[^>]*role="status"[^>]*>.*?<\/div>/s);
    expect(aviso![0]).toContain(consejo);
  });

  {
    const LINEAS: Record<string, [RegExp, string]> = {
      temperatura: [/19°C/, "19°C"],
      estado: [/Tormenta/, "Tormenta"],
      sensacion: [/Sensación/, "Sensación 24°C"],
      humedad: [/Humedad/, "Humedad 86%"],
      viento: [/Viento/, "Viento 12 km/h"],
      direccion: [/del oeste/, "del oeste"],
      rafagas: [/Ráfagas/, "Ráfagas 31 km/h"],
      uv: [/UV/, "UV 10 · muy alto"],
      salida: [/Sale el sol/, "Sale el sol 06:04"],
      puesta: [/Se pone el sol/, "Se pone el sol 20:13"],
      lluvia: [/Lluvia caída/, "Lluvia caída 2,4 mm"],
      maxima: [/Máxima/, "Máxima 32°C"],
      minima: [/Mínima/, "Mínima 17°C"],
    };

    function cuerpo(
      cambioCurrent: Record<string, unknown>,
      cambioDaily: Record<string, unknown[]>,
      precipitation: unknown[],
    ) {
      return {
        current: {
          time: "2026-11-04T13:45",
          temperature_2m: 19.1,
          apparent_temperature: 23.6,
          relative_humidity_2m: 86,
          wind_speed_10m: 12.4,
          wind_gusts_10m: 30.6,
          wind_direction_10m: 270,
          weather_code: 95,
          ...cambioCurrent,
        },
        hourly: {
          time: ["2026-11-04T01:00", "2026-11-04T13:00", "2026-11-04T15:00"],
          precipitation,
        },
        daily: {
          ...DIAS,
          temperature_2m_max: [31.6, 25.2, 26.6, 22.1],
          uv_index_max: [9.5, 4, 5, 6],
          sunrise: ["2026-11-04T06:04", "", "", ""],
          sunset: ["2026-11-04T20:13", "", "", ""],
          ...cambioDaily,
        },
      };
    }

    const enCurrent = (campo: string, valor: unknown, falta: string[]) => ({
      nombre: `current.${campo} = ${JSON.stringify(valor)}`,
      cuerpo: cuerpo({ [campo]: valor }, {}, [0.4, 2, 5]),
      falta,
    });
    const enDaily = (campo: string, valor: unknown, falta: string[]) => ({
      nombre: `daily.${campo}[0] = ${JSON.stringify(valor)}`,
      cuerpo: cuerpo(
        {},
        { [campo]: [valor, "", "", ""].map((v, i) => (i ? "" : v)) },
        [0.4, 2, 5],
      ),
      falta,
    });
    const enLluvia = (nombre: string, precipitation: unknown[]) => ({
      nombre,
      cuerpo: cuerpo({}, {}, precipitation),
      falta: ["lluvia"],
    });

    const filas = [
      ...[null, "x"].flatMap((v) => [
        enCurrent("temperature_2m", v, ["temperatura"]),
        enCurrent("apparent_temperature", v, ["sensacion"]),
        enCurrent("relative_humidity_2m", v, ["humedad"]),
        enCurrent("wind_speed_10m", v, ["viento", "direccion"]),
        enCurrent("wind_gusts_10m", v, ["rafagas"]),
        enCurrent("wind_direction_10m", v, ["direccion"]),
        enCurrent("weather_code", v, ["estado"]),
        enDaily("uv_index_max", v, ["uv"]),
      ]),
      enCurrent("wind_direction_10m", 400, ["direccion"]),
      enCurrent("weather_code", 999, ["estado"]),
      enDaily("sunrise", null, ["salida"]),
      enDaily("sunrise", "06:04", ["salida"]),
      enDaily("sunset", null, ["puesta"]),
      enDaily("sunset", "06:04", ["puesta"]),
      enLluvia("una hora pasada de lluvia en null", [null, 2, 5]),
      enLluvia("una hora pasada de lluvia en x", [0.4, "x", 5]),
      {
        nombre: "current.time = null",
        cuerpo: cuerpo({ time: null }, {}, [0.4, 2, 5]),
        falta: ["lluvia"],
      },
    ];

    const verificar = async ({
      cuerpo,
      falta,
    }: {
      cuerpo: unknown;
      falta: string[];
    }) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(new Response(JSON.stringify(cuerpo))),
      );

      const html = renderToStaticMarkup(await ClimaPage());

      const texto = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      for (const [clave, [ausente, presente]] of Object.entries(LINEAS)) {
        if (falta.includes(clave)) expect(texto).not.toMatch(ausente);
        else expect(texto).toContain(presente);
      }
      expect(texto).not.toMatch(/(^|[^\d])0°C/);
      expect(html).not.toMatch(/undefined|NaN|null/);
    };

    describe("I-352 un dato que falta no se muestra", () => {
      it.each(filas)("$nombre", verificar);
    });

    describe("I-354 Hoy sin máxima o sin mínima", () => {
      it.each(
        [null, "x"].flatMap((v) => [
          enDaily("temperature_2m_max", v, ["maxima"]),
          enDaily("temperature_2m_min", v, ["minima"]),
        ]),
      )("$nombre", verificar);
    });
  }

  describe("I-353 un bloque sin datos no muestra su título", () => {
    const HOY = {
      time: ["2026-11-04T01:00"],
      precipitation: [0.4],
    };
    const DIARIO = {
      ...DIAS,
      uv_index_max: [9.5, 4, 5, 6],
      sunrise: ["2026-11-04T06:04", "", "", ""],
      sunset: ["2026-11-04T20:13", "", "", ""],
    };
    const TODO_NULL = {
      time: null,
      temperature_2m: null,
      apparent_temperature: null,
      relative_humidity_2m: null,
      wind_speed_10m: null,
      wind_gusts_10m: null,
      wind_direction_10m: null,
      weather_code: null,
    };

    it.each([
      { nombre: "sin current", extra: {} },
      { nombre: "current con todo en null", extra: { current: TODO_NULL } },
    ])("$nombre: no hay Ahora, sí Hoy y los 3 días", async ({ extra }) => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            new Response(
              JSON.stringify({ ...extra, hourly: HOY, daily: DIARIO }),
            ),
          ),
      );

      const html = renderToStaticMarkup(await ClimaPage());

      expect(html).not.toContain(">Ahora<");
      expect(html).toContain(">Hoy<");
      expect(html).toContain("Mañana");
      expect(html).toContain("Viernes 6");
      expect(html).toContain("Sábado 7");
      expect(html).not.toContain("No pudimos traer el pronóstico");
    });

    it("sin ningún dato de hoy no hay Hoy", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              daily: {
                ...DIAS,
                temperature_2m_max: [null, 25.2, 26.6, 22.1],
                temperature_2m_min: [null, 15.2, 16.1, 14.3],
                uv_index_max: [null, 4, 5, 6],
                sunrise: [null, "", "", ""],
                sunset: [null, "", "", ""],
              },
            }),
          ),
        ),
      );

      const html = renderToStaticMarkup(await ClimaPage());

      expect(html).not.toContain(">Hoy<");
      expect(html).toContain("Mañana");
    });
  });

  describe("I-355 cuándo se muestra Hoy", () => {
    const DIARIO = {
      ...DIAS,
      uv_index_max: [9.5, 4, 5, 6],
      sunrise: ["2026-11-04T06:04", "", "", ""],
      sunset: ["2026-11-04T20:13", "", "", ""],
    };

    it("sin hourly y con daily[0] válido hay Hoy, sin Lluvia caída", async () => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(new Response(JSON.stringify({ daily: DIARIO }))),
      );

      const html = renderToStaticMarkup(await ClimaPage());

      const texto = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      expect(html).toContain(">Hoy<");
      for (const rotulo of [
        "Máxima",
        "Mínima",
        "UV",
        "Sale el sol",
        "Se pone el sol",
      ])
        expect(texto).toContain(rotulo);
      expect(texto).not.toContain("Lluvia caída");
    });

    it.each([
      { nombre: "sin time", hourly: { precipitation: [0.4] } },
      { nombre: "sin precipitation", hourly: { time: ["2026-11-04T01:00"] } },
      {
        nombre: "precipitation no es un array",
        hourly: { time: ["2026-11-04T01:00"], precipitation: "x" },
      },
    ])(
      "I-359 hourly incompleto ($nombre): no lanza y no hay Lluvia caída",
      async ({ hourly }) => {
        vi.stubGlobal(
          "fetch",
          vi.fn().mockResolvedValue(
            new Response(
              JSON.stringify({
                current: { time: "2026-11-04T13:45" },
                hourly,
                daily: DIARIO,
              }),
            ),
          ),
        );

        const html = renderToStaticMarkup(await ClimaPage());

        const texto = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
        for (const rotulo of [
          "Máxima",
          "Mínima",
          "UV",
          "Sale el sol",
          "Se pone el sol",
        ])
          expect(texto).toContain(rotulo);
        expect(texto).not.toContain("Lluvia caída");
      },
    );

    it.each([{ hora: "2026-11-04" }, { hora: "" }])(
      "I-360 current.time sin la forma de Open-Meteo ($hora): no hay Lluvia caída ni No llovió",
      async ({ hora }) => {
        vi.stubGlobal(
          "fetch",
          vi.fn().mockResolvedValue(
            new Response(
              JSON.stringify({
                current: { time: hora },
                hourly: {
                  time: ["2026-11-04T01:00"],
                  precipitation: [0.4],
                },
                daily: DIARIO,
              }),
            ),
          ),
        );

        const html = renderToStaticMarkup(await ClimaPage());

        const texto = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
        expect(texto).not.toContain("Lluvia caída");
        expect(texto).not.toContain("No llovió");
      },
    );

    it("con hourly, current.time null y daily[0] todo en null no hay Hoy", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              current: { time: null },
              hourly: { time: ["2026-11-04T01:00"], precipitation: [0.4] },
              daily: {
                ...DIAS,
                temperature_2m_max: [null, 25.2, 26.6, 22.1],
                temperature_2m_min: [null, 15.2, 16.1, 14.3],
                uv_index_max: [null, 4, 5, 6],
                sunrise: [null, "", "", ""],
                sunset: [null, "", "", ""],
              },
            }),
          ),
        ),
      );

      const html = renderToStaticMarkup(await ClimaPage());

      expect(html).not.toContain(">Hoy<");
      expect(html).toContain("Mañana");
    });
  });

  it("I-350 sin clima fuerte no hay aviso con role status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuestaOpenMeteo()));

    const html = renderToStaticMarkup(await ClimaPage());

    expect(html).not.toContain('role="status"');
  });

  it("I-31 con OPEN_METEO_URL y OPEN_METEO_API_KEY la consulta va a esa base con apikey; sin ellas, al host por defecto sin apikey", async () => {
    vi.stubEnv("OPEN_METEO_URL", "https://customer-api.open-meteo.com");
    vi.stubEnv("OPEN_METEO_API_KEY", "abc");
    const conVariables = vi.fn().mockResolvedValue(respuestaOpenMeteo());
    vi.stubGlobal("fetch", conVariables);

    await ClimaPage();

    const llamada = String(conVariables.mock.calls[0][0]);
    expect(llamada.startsWith("https://customer-api.open-meteo.com/")).toBe(
      true,
    );
    expect(new URL(llamada).searchParams.get("apikey")).toBe("abc");

    vi.stubEnv("OPEN_METEO_URL", undefined);
    vi.stubEnv("OPEN_METEO_API_KEY", undefined);
    const sinVariables = vi.fn().mockResolvedValue(respuestaOpenMeteo());
    vi.stubGlobal("fetch", sinVariables);

    await ClimaPage();

    const url = new URL(String(sinVariables.mock.calls[0][0]));
    expect(url.host).toBe("api.open-meteo.com");
    expect(url.searchParams.has("apikey")).toBe(false);
  });

  it("I-24 muestra la atribución a Open-Meteo", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuestaOpenMeteo()));

    const html = renderToStaticMarkup(await ClimaPage());

    expect(html).toContain("Datos: Open-Meteo");
  });

  it("I-26 sin sesión redirige a /login y no llama a fetch", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null as never);
    vi.mocked(redirect).mockImplementationOnce(() => {
      throw new Error("NEXT_REDIRECT;replace;/login;307;");
    });
    const fetchMock = vi.fn().mockResolvedValue(respuestaOpenMeteo());
    vi.stubGlobal("fetch", fetchMock);

    await expect(ClimaPage()).rejects.toThrow("NEXT_REDIRECT;replace;/login");

    expect(redirect).toHaveBeenCalledWith("/login");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("I-27 si Open-Meteo responde 500 muestra el mensaje y el enlace a /inicio, sin días", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(respuestaOpenMeteo({}, 500)),
    );

    const html = renderToStaticMarkup(await ClimaPage());

    expect(html).toContain("No pudimos traer el pronóstico, probá más tarde");
    expect(html).toMatch(/<a [^>]*href="\/inicio"[^>]*>Volver al inicio<\/a>/);
    expect(html).not.toContain("Mañana");
  });

  it("I-28 si fetch rechaza muestra el mensaje y el enlace a /inicio, sin lanzar", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("fetch failed")),
    );

    const html = renderToStaticMarkup(await ClimaPage());

    expect(html).toContain("No pudimos traer el pronóstico, probá más tarde");
    expect(html).toMatch(/<a [^>]*href="\/inicio"[^>]*>Volver al inicio<\/a>/);
    expect(html).not.toContain("Mañana");
  });

  it("I-29 si Open-Meteo no responde, a los 3000 ms muestra el mensaje", async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal(
        "fetch",
        vi.fn(
          (_url: string, init: { signal: AbortSignal }) =>
            new Promise((_resolve, reject) => {
              init.signal.addEventListener("abort", () =>
                reject(new DOMException("aborted", "AbortError")),
              );
            }),
        ),
      );
      let terminada = false;
      const pagina = ClimaPage().then((r) => {
        terminada = true;
        return r;
      });

      await vi.advanceTimersByTimeAsync(2999);
      expect(terminada).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      const html = renderToStaticMarkup(await pagina);

      expect(terminada).toBe(true);
      expect(html).toContain("No pudimos traer el pronóstico, probá más tarde");
      expect(html).toMatch(
        /<a [^>]*href="\/inicio"[^>]*>Volver al inicio<\/a>/,
      );
      expect(html).not.toContain("Mañana");
    } finally {
      vi.useRealTimers();
    }
  });

  it("I-366 si daily trae solo 6 días muestra el mensaje, sin días a medias", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        respuestaOpenMeteo({
          time: DIAS.time.slice(0, 6),
          weather_code: DIAS.weather_code.slice(0, 6),
          temperature_2m_max: DIAS.temperature_2m_max.slice(0, 6),
          temperature_2m_min: DIAS.temperature_2m_min.slice(0, 6),
          precipitation_probability_max:
            DIAS.precipitation_probability_max.slice(0, 6),
        }),
      ),
    );

    const html = renderToStaticMarkup(await ClimaPage());

    expect(html).toContain("No pudimos traer el pronóstico, probá más tarde");
    expect(html).toMatch(/<a [^>]*href="\/inicio"[^>]*>Volver al inicio<\/a>/);
    expect(html).not.toContain("Mañana");
    expect(html).not.toContain("Viernes 6");
  });

  describe("I-32 responde 200 pero el cuerpo no sirve", () => {
    it("(a) el cuerpo no es JSON: mensaje y enlace, sin lanzar", async () => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            new Response("<html>Bad gateway</html>", { status: 200 }),
          ),
      );

      esperarError(renderToStaticMarkup(await ClimaPage()));
    });

    it("(b) el JSON no trae daily: mensaje y enlace, sin lanzar", async () => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            new Response(JSON.stringify({ error: true }), { status: 200 }),
          ),
      );

      esperarError(renderToStaticMarkup(await ClimaPage()));
    });

    it("(c) el cuerpo se cuelga y a los 3000 ms se aborta: mensaje y enlace, sin lanzar", async () => {
      vi.useFakeTimers();
      try {
        vi.stubGlobal(
          "fetch",
          vi.fn((_url: string, init: { signal: AbortSignal }) => {
            const cuerpo = new ReadableStream({
              start(controlador) {
                init.signal.addEventListener("abort", () =>
                  controlador.error(new DOMException("aborted", "AbortError")),
                );
              },
            });
            return Promise.resolve(new Response(cuerpo, { status: 200 }));
          }),
        );
        let terminada = false;
        const pagina = ClimaPage().then((r) => {
          terminada = true;
          return r;
        });

        await vi.advanceTimersByTimeAsync(2999);
        expect(terminada).toBe(false);
        await vi.advanceTimersByTimeAsync(1);
        const html = renderToStaticMarkup(await pagina);

        expect(terminada).toBe(true);
        esperarError(html);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe("I-33 responde 200 pero la forma del cuerpo es rara", () => {
    function sinSerie(nombre: string) {
      const daily: Record<string, unknown> = { ...DIAS };
      delete daily[nombre];
      return daily;
    }

    function responde(cuerpo: unknown) {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            new Response(JSON.stringify(cuerpo), { status: 200 }),
          ),
      );
    }

    it("(a) el cuerpo es el JSON null: mensaje y enlace, sin lanzar", async () => {
      responde(null);

      esperarError(renderToStaticMarkup(await ClimaPage()));
    });

    it("(b) daily no trae time: mensaje y enlace, sin lanzar", async () => {
      responde({ daily: sinSerie("time") });

      esperarError(renderToStaticMarkup(await ClimaPage()));
    });

    function esperarTresDias(html: string) {
      expect(html).not.toContain("No pudimos traer");
      expect(html).toContain("Mañana");
      expect(html).toContain("Viernes 6");
      expect(html).toContain("Sábado 7");
    }

    it("(c) falta la serie temperature_2m_max entera: los 3 días sin Máx y con sus otros datos", async () => {
      responde({ daily: sinSerie("temperature_2m_max") });

      const html = renderToStaticMarkup(await ClimaPage());

      esperarTresDias(html);
      expect(html).not.toContain("Máx");
      expect(html).toContain("Mín 15°C");
      expect(html).toContain("Mín 16°C");
      expect(html).toContain("Mín 14°C");
      expect(html).toContain("Lluvia 10%");
      expect(html).toContain("Lluvia 30%");
      expect(html).toContain("Lluvia 80%");
      expect(html).toContain("Nublado");
    });

    it("(d) falta la serie temperature_2m_min entera: los 3 días sin Mín y con sus otros datos", async () => {
      responde({ daily: sinSerie("temperature_2m_min") });

      const html = renderToStaticMarkup(await ClimaPage());

      esperarTresDias(html);
      expect(html).not.toContain("Mín");
      expect(html).toContain("Máx 25°C");
      expect(html).toContain("Máx 27°C");
      expect(html).toContain("Máx 22°C");
      expect(html).toContain("Lluvia 10%");
      expect(html).toContain("Lluvia 30%");
      expect(html).toContain("Lluvia 80%");
      expect(html).toContain("Nublado");
    });

    it("(e) falta la serie precipitation_probability_max entera: los 3 días sin Lluvia y con sus otros datos", async () => {
      responde({ daily: sinSerie("precipitation_probability_max") });

      const html = renderToStaticMarkup(await ClimaPage());

      esperarTresDias(html);
      // "Lluvia" también es el estado del cielo del día 3 (código 61)
      expect(html).not.toMatch(/Lluvia \d/);
      expect(html).not.toContain("%");
      expect(html).toContain("Máx 25°C");
      expect(html).toContain("Máx 27°C");
      expect(html).toContain("Máx 22°C");
      expect(html).toContain("Mín 15°C");
      expect(html).toContain("Mín 16°C");
      expect(html).toContain("Mín 14°C");
      expect(html).toContain("Nublado");
    });

    it("(f) falta la serie weather_code entera: los 3 días sin estado y con sus otros datos", async () => {
      responde({ daily: sinSerie("weather_code") });

      const html = renderToStaticMarkup(await ClimaPage());

      esperarTresDias(html);
      expect(html.slice(html.indexOf("<ul"))).not.toContain("aria-hidden");
      expect(html).not.toContain("Nublado");
      expect(html).not.toContain("Parcialmente nublado");
      expect(html).toContain("Máx 25°C");
      expect(html).toContain("Mín 16°C");
      expect(html).toContain("Lluvia 30%");
      expect(html).toContain("Lluvia 80%");
    });
  });

  describe("I-23 datos raros por día", () => {
    async function pagina(cambios: Record<string, unknown[]>) {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            respuestaOpenMeteo({ weather_code: [0, 2, 3, 1], ...cambios }),
          ),
      );
      const html = renderToStaticMarkup(await ClimaPage());
      expect(html).not.toContain("No pudimos traer el pronóstico");
      expect(html).not.toContain("undefined");
      expect(html).not.toContain("NaN");
      expect(html).not.toContain("Infinity");
      const desde = html.indexOf("Viernes 6");
      expect(desde).toBeGreaterThan(-1);
      const hasta = html.indexOf("Sábado 7");
      return {
        html,
        viernes: html.slice(desde, hasta),
        resto: html.slice(0, desde) + html.slice(hasta),
      };
    }

    it("(a) máxima null: ese día sin Máx, los otros con Máx", async () => {
      const { viernes, resto } = await pagina({
        temperature_2m_max: [31.4, 25.2, null, 22.1],
      });
      expect(viernes).not.toContain("Máx");
      expect(viernes).toContain("Mín 16°C");
      expect(viernes).toContain("Lluvia 30%");
      expect(resto).toContain("Máx 25°C");
      expect(resto).toContain("Máx 22°C");
    });

    it("(b) lluvia inválida: ese día sin Lluvia", async () => {
      const { viernes, resto } = await pagina({
        precipitation_probability_max: [0, 10, INF, 80],
      });
      expect(viernes).not.toContain("Lluvia");
      expect(viernes).toContain("Máx 27°C");
      expect(viernes).toContain("Mín 16°C");
      expect(resto).toContain("Lluvia 10%");
    });

    it("(c) weather_code desconocido: ese día sin estado", async () => {
      const { viernes } = await pagina({ weather_code: [0, 2, 999, 1] });
      expect(viernes).not.toContain("Nublado");
      expect(viernes).not.toContain("aria-hidden");
      expect(viernes).toContain("Máx 27°C");
      expect(viernes).toContain("Lluvia 30%");
    });

    it("(d) mínima inválida: ese día sin Mín, los otros con Mín", async () => {
      const { viernes, resto } = await pagina({
        temperature_2m_min: [17.4, 15.2, INF, 14.3],
      });
      expect(viernes).not.toContain("Mín");
      expect(viernes).toContain("Máx 27°C");
      expect(viernes).toContain("Lluvia 30%");
      expect(resto).toContain("Mín 15°C");
      expect(resto).toContain("Mín 14°C");
    });
  });

  describe("regresiones de la revisión", () => {
    function responde(cambios: Record<string, unknown[]>) {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(respuestaOpenMeteo(cambios)),
      );
    }

    it("I-34 un dato omitido desaparece limpio del texto, sin false", async () => {
      responde({ temperature_2m_max: [31.4, 25.2, null, 22.1] });

      const html = renderToStaticMarkup(await ClimaPage());

      expect(html).toContain(">Mín 16°C</p>");
      expect(html).not.toContain("false");
    });

    it("I-35 el valor 0 es válido en máxima, mínima y lluvia", async () => {
      responde({
        temperature_2m_max: [31.4, 0, 26.6, 22.1],
        temperature_2m_min: [17.4, 0, 16.1, 14.3],
        precipitation_probability_max: [0, 0, 30, 80],
      });

      const html = renderToStaticMarkup(await ClimaPage());

      expect(html).toContain(">Máx 0°C · Mín 0°C</p>");
      expect(html).toContain(">Lluvia 0%</p>");
    });

    it("I-36 una mínima con fracción .5 se redondea hacia arriba", async () => {
      responde({ temperature_2m_min: [17.4, 14.5, 16.1, 14.3] });

      const html = renderToStaticMarkup(await ClimaPage());

      expect(html).toContain("Mín 15°C");
    });

    const series: [string, string][] = [
      ["temperature_2m_max", "Máx"],
      ["temperature_2m_min", "Mín"],
      ["precipitation_probability_max", "Lluvia"],
    ];
    const valores: [string, unknown][] = [
      ["null", null],
      ["1e999", INF],
    ];
    for (const [serie, etiqueta] of series) {
      for (const [nombreValor, valor] of valores) {
        it(`I-37 ${serie} con ${nombreValor} en Viernes 6: ese día sin ${etiqueta}`, async () => {
          const base = DIAS[serie as keyof typeof DIAS] as unknown[];
          responde({
            weather_code: [0, 2, 3, 1],
            [serie]: [base[0], base[1], valor, base[3]],
          });

          const html = renderToStaticMarkup(await ClimaPage());
          const desde = html.indexOf("Viernes 6");
          const viernes = html.slice(desde, html.indexOf("Sábado 7"));

          expect(html).not.toContain("No pudimos traer");
          expect(desde).toBeGreaterThan(-1);
          expect(viernes).not.toContain(etiqueta);
          expect(viernes).not.toMatch(/undefined|NaN|Infinity|null|false/);
          expect(html.slice(0, desde)).toContain(etiqueta);
        });
      }
    }

    it("I-38 una sesión sin user redirige a /login y no llama a fetch", async () => {
      vi.mocked(auth).mockResolvedValueOnce({} as never);
      vi.mocked(redirect).mockImplementationOnce(() => {
        throw new Error("NEXT_REDIRECT;replace;/login;307;");
      });
      const fetchMock = vi.fn().mockResolvedValue(respuestaOpenMeteo());
      vi.stubGlobal("fetch", fetchMock);

      await expect(ClimaPage()).rejects.toThrow("NEXT_REDIRECT;replace;/login");

      expect(redirect).toHaveBeenCalledWith("/login");
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("I-40 la consulta va a la ruta /v1/forecast", async () => {
      const fetchMock = vi.fn().mockResolvedValue(respuestaOpenMeteo());
      vi.stubGlobal("fetch", fetchMock);

      await ClimaPage();

      expect(new URL(String(fetchMock.mock.calls[0][0])).pathname).toBe(
        "/v1/forecast",
      );
    });

    it("I-41 sin OPEN_METEO_URL el origen de la consulta es exactamente https://api.open-meteo.com", async () => {
      vi.stubEnv("OPEN_METEO_URL", undefined);
      const fetchMock = vi.fn().mockResolvedValue(respuestaOpenMeteo());
      vi.stubGlobal("fetch", fetchMock);

      await ClimaPage();

      expect(new URL(String(fetchMock.mock.calls[0][0])).origin).toBe(
        "https://api.open-meteo.com",
      );
    });

    for (const [serie, etiqueta] of series) {
      it(`I-42 ${serie} con el texto "x" en Viernes 6: ese día sin ${etiqueta}, sin NaN`, async () => {
        const base = DIAS[serie as keyof typeof DIAS] as unknown[];
        responde({
          weather_code: [0, 2, 3, 1],
          [serie]: [base[0], base[1], "x", base[3]],
        });

        const html = renderToStaticMarkup(await ClimaPage());
        const desde = html.indexOf("Viernes 6");
        const viernes = html.slice(desde, html.indexOf("Sábado 7"));

        expect(html).not.toContain("No pudimos traer");
        expect(desde).toBeGreaterThan(-1);
        expect(viernes).not.toContain(etiqueta);
        expect(html).not.toContain("NaN");
        expect(html.slice(0, desde)).toContain(etiqueta);
      });
    }
  });

  describe("reportes del barrio", () => {
    const AHORA = new Date("2026-12-11T15:00:00.000Z");
    const FOTO =
      "https://abc.supabase.co/storage/v1/object/public/images/a.jpg";
    const hace = (ms: number) => new Date(AHORA.getTime() - ms);
    const reporte = (tipo: string, extra: Record<string, unknown> = {}) => ({
      id: 1,
      autorId: 7,
      tipo,
      detalle: null,
      imagenes: [],
      createdAt: hace(60_000),
      autor: { nombre: "Ana", apellido: "Pérez" },
      ...extra,
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.mocked(prisma.reporteClima.findMany).mockResolvedValue([]);
    });

    it("I-379 lista los reportes de las últimas 24 h, del más nuevo al más viejo, con quién y hace cuánto", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(AHORA);
      vi.mocked(auth).mockResolvedValueOnce({ user: { id: "42" } } as never);
      vi.mocked(prisma.reporteClima.findMany).mockResolvedValue([
        reporte("GRANIZO", {
          autorId: 42,
          detalle: "Piedras chicas",
          imagenes: [FOTO],
          createdAt: hace(5 * 60_000),
        }),
        reporte("CALLE_ANEGADA", {
          id: 2,
          autorId: 8,
          createdAt: hace(2 * 3_600_000),
        }),
      ] as never);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuestaOpenMeteo()));

      const html = renderToStaticMarkup(await ClimaPage());

      const args = vi.mocked(prisma.reporteClima.findMany).mock.lastCall?.[0];
      expect(args?.where).toEqual({
        createdAt: { gt: new Date(AHORA.getTime() - 24 * 3_600_000) },
      });
      expect(args?.orderBy).toEqual({ createdAt: "desc" });
      const seccion = html.slice(html.indexOf("Reportes del barrio"));
      const orden = [
        "🧊</span>Granizo",
        "Piedras chicas",
        "Foto del reporte: Granizo",
        "Vos",
        "hace 5 min",
        "🌊</span>Calle anegada",
        "Ana P.",
        "hace 2 h",
      ].map((t) => seccion.indexOf(t));
      expect(orden.every((i) => i > -1)).toBe(true);
      expect([...orden].sort((a, b) => a - b)).toEqual(orden);
      expect(html).toContain(`<a href="${FOTO}" target="_blank"`);
      expect(html).toMatch(/<img [^>]*alt="Foto del reporte: Granizo"/);
    });

    it("I-380 con aviso de clima fuerte, Reportes del barrio va tras el aviso y antes de Ahora, con el enlace a /clima/reportar", async () => {
      vi.mocked(prisma.reporteClima.findMany).mockResolvedValue([
        reporte("GRANIZO"),
      ] as never);
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              current: { temperature_2m: 20, weather_code: 0 },
              daily: { ...DIAS, weather_code: [95, 0, 0, 0, 0, 0, 0] },
            }),
          ),
        ),
      );

      const html = renderToStaticMarkup(await ClimaPage());

      const h2 = [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((m) => m[1]);
      expect(h2).toEqual([
        "Reportes del barrio",
        "Ahora",
        "Hoy",
        "Próximos días",
      ]);
      expect(html.indexOf('role="status"')).toBeGreaterThan(-1);
      expect(html.indexOf('role="status"')).toBeLessThan(
        html.indexOf("Reportes del barrio"),
      );
      const seccion = html.slice(
        html.indexOf("Reportes del barrio"),
        html.indexOf("Ahora"),
      );
      expect(seccion).toMatch(
        /<a [^>]*href="\/clima\/reportar"[^>]*>Reportar el clima<\/a>/,
      );
    });

    it("I-381 sin reportes, dice que nadie reportó en 24 h y el enlace Reportar el clima sigue", async () => {
      vi.mocked(prisma.reporteClima.findMany).mockResolvedValue([] as never);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuestaOpenMeteo()));

      const html = renderToStaticMarkup(await ClimaPage());

      expect(html).toContain("Nadie reportó el clima en las últimas 24 horas.");
      expect(html).toMatch(
        /<a [^>]*href="\/clima\/reportar"[^>]*>Reportar el clima<\/a>/,
      );
    });

    it("I-395 un reporte con 3 fotos las muestra en grilla cuadrada, cada una enlazada y numerada", async () => {
      const fotos = ["a", "b", "c"].map((n) =>
        FOTO.replace("a.jpg", `${n}.jpg`),
      );
      vi.mocked(prisma.reporteClima.findMany).mockResolvedValue([
        reporte("GRANIZO", { imagenes: fotos }),
      ] as never);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuestaOpenMeteo()));

      const html = renderToStaticMarkup(await ClimaPage());

      expect(html).toContain("grid-cols-3");
      for (const [i, url] of fotos.entries()) {
        expect(html).toContain(`<a href="${url}" target="_blank"`);
        expect(html).toContain(`alt="Foto ${i + 1} de 3 del reporte: Granizo"`);
      }
      expect(html.match(/aspect-square/g)).toHaveLength(3);
    });

    it("I-396 una sola foto va en marco 16:9, no a su tamaño original", async () => {
      vi.mocked(prisma.reporteClima.findMany).mockResolvedValue([
        reporte("GRANIZO", { imagenes: [FOTO] }),
      ] as never);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuestaOpenMeteo()));

      const html = renderToStaticMarkup(await ClimaPage());

      expect(html).toMatch(/<a href="[^"]*a\.jpg"[^>]*aspect-\[16\/9\]/);
      expect(html).toContain("object-cover");
    });

    it("I-397 cada reporte tiene su ancla y el botón Compartir en WhatsApp", async () => {
      vi.mocked(prisma.reporteClima.findMany).mockResolvedValue([
        reporte("GRANIZO", { id: 5 }),
        reporte("CALLE_ANEGADA", { id: 6 }),
      ] as never);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuestaOpenMeteo()));

      const html = renderToStaticMarkup(await ClimaPage());

      expect(html).toContain('id="reporte-5"');
      expect(html).toContain('id="reporte-6"');
      expect(html.match(/📤 Compartir en WhatsApp/g)).toHaveLength(2);
    });

    it("I-433 el mapa va entre Reportar el clima y la lista, y recibe solo los siete datos de cada reporte", async () => {
      vi.mocked(auth).mockResolvedValueOnce({ user: { id: "42" } } as never);
      vi.mocked(prisma.reporteClima.findMany).mockResolvedValue([
        reporte("GRANIZO", {
          id: 5,
          autorId: 42,
          detalle: "Piedras chicas",
          imagenes: [FOTO],
          latitud: -31.41,
          longitud: -64.19,
          createdAt: hace(5 * 60_000),
        }),
        reporte("CALLE_ANEGADA", {
          id: 6,
          autorId: 8,
          latitud: -31.43,
          longitud: -64.21,
          createdAt: hace(2 * 3_600_000),
        }),
      ] as never);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuestaOpenMeteo()));

      const html = renderToStaticMarkup(await ClimaPage());

      const boton = html.indexOf("Reportar el clima");
      const marca = html.indexOf("MARCA-MAPA");
      expect(boton).toBeGreaterThan(-1);
      expect(marca).toBeGreaterThan(boton);
      expect(html.indexOf("<ul", boton)).toBeGreaterThan(marca);
      expect(mapa.props).toEqual([
        {
          reportes: [
            {
              id: 5,
              tipo: "GRANIZO",
              detalle: "Piedras chicas",
              imagenes: [FOTO],
              latitud: -31.41,
              longitud: -64.19,
              createdAt: hace(5 * 60_000),
            },
            {
              id: 6,
              tipo: "CALLE_ANEGADA",
              detalle: null,
              imagenes: [],
              latitud: -31.43,
              longitud: -64.21,
              createdAt: hace(2 * 3_600_000),
            },
          ],
        },
      ]);
    });

    it("I-434 sin reportes no monta el mapa y dice que nadie reportó", async () => {
      vi.mocked(prisma.reporteClima.findMany).mockResolvedValue([] as never);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuestaOpenMeteo()));

      const html = renderToStaticMarkup(await ClimaPage());

      expect(mapa.props).toEqual([]);
      expect(html).toContain("Nadie reportó el clima en las últimas 24 horas.");
    });

    for (const [tipo, texto] of [
      ["GRANIZO", "🧊</span>Granizo"],
      ["LLUVIA_FUERTE", "🌧️</span>Lluvia fuerte"],
      ["VIENTO_FUERTE", "💨</span>Viento fuerte"],
      ["CALLE_ANEGADA", "🌊</span>Calle anegada"],
    ]) {
      it(`I-379 el tipo ${tipo} se muestra como "${texto}"`, async () => {
        vi.mocked(prisma.reporteClima.findMany).mockResolvedValue([
          reporte(tipo),
        ] as never);
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuestaOpenMeteo()));

        const html = renderToStaticMarkup(await ClimaPage());

        expect(html).toContain(texto);
      });
    }
  });

  describe("cartel del SMN", () => {
    it("I-411 con aviso de clima fuerte el cartel va después del h1 y antes del aviso; con Open-Meteo en 500 se ven el cartel y el error", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              current: { temperature_2m: 20, weather_code: 0 },
              daily: { ...DIAS, weather_code: [95, 0, 0, 0] },
            }),
          ),
        ),
      );

      const html = renderToStaticMarkup(await ClimaPage());

      const orden = ["Pronóstico</h1>", "MARCA-CARTEL", 'role="status"'].map(
        (t) => html.indexOf(t),
      );
      expect(orden.every((i) => i >= 0)).toBe(true);
      expect(orden).toEqual([...orden].sort((a, b) => a - b));

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(respuestaOpenMeteo({}, 500)),
      );

      const error = renderToStaticMarkup(await ClimaPage());

      expect(error).toContain("MARCA-CARTEL");
      expect(error).toContain(
        "No pudimos traer el pronóstico, probá más tarde",
      );
    });

    it("I-412 con el cartel suspendido para siempre muestra Reportes del barrio y, con Open-Meteo en 500, el error", async () => {
      cartel.suspendido = true;
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuestaOpenMeteo()));

      const html = renderToStaticMarkup(await ClimaPage());

      expect(html).toContain("Reportes del barrio");
      expect(html).not.toContain("MARCA-CARTEL");

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(respuestaOpenMeteo({}, 500)),
      );

      const error = renderToStaticMarkup(await ClimaPage());

      expect(error).toContain(
        "No pudimos traer el pronóstico, probá más tarde",
      );
    });
  });
});
