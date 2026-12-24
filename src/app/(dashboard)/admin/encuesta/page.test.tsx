import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PREGUNTAS_ENCUESTA } from "@/lib/encuesta";

const { auth, findMany } = vi.hoisted(() => ({
  auth: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    usuario: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ verificado: true, pruebaHasta: null }),
    },
    respuestaEncuesta: { findMany },
  },
}));

import { redirect } from "next/navigation";
import AdminEncuestaPage from "./page";

const respuesta = (
  ronda: string,
  facilidad: number,
  seLee: string,
  nps: number,
  gusta: string | null = null,
  cambiaria: string | null = null,
) => ({ ronda, facilidad, seLee, nps, gusta, cambiaria });

async function html(): Promise<string> {
  return renderToStaticMarkup(await AdminEncuestaPage());
}

describe("/admin/encuesta", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-20T15:00:00Z"));
    auth.mockResolvedValue({ user: { id: "1", role: "ADMIN" } });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("I-181 · el admin ve los números y comentarios de la ronda", async () => {
    findMany.mockResolvedValue([
      respuesta("2026-T4", 4, "SI", 10, "Los avisos", null),
      respuesta("2026-T4", 5, "SI", 8, null, "Más letra"),
      respuesta("2026-T4", 4, "NO", 3),
    ]);
    const salida = await html();
    expect(salida).toContain("4.\u00BA trimestre de 2026");
    expect(salida).toContain("3 respuestas");
    expect(salida).toContain("4,3");
    expect(salida).toContain("67%");
    expect(salida).toContain("Sí 2 · Más o menos 0 · No 1");
    expect(salida).toContain("1 promotor · 1 pasivo · 1 detractor");
    expect(salida).toMatch(/NPS[^]*?>0</);
    const pGusta = salida.indexOf(PREGUNTAS_ENCUESTA.gusta);
    const pCambiaria = salida.indexOf(PREGUNTAS_ENCUESTA.cambiaria);
    const avisos = salida.indexOf("Los avisos");
    const letra = salida.indexOf("Más letra");
    expect(pGusta).toBeGreaterThan(-1);
    expect(avisos).toBeGreaterThan(pGusta);
    expect(avisos).toBeLessThan(pCambiaria);
    expect(letra).toBeGreaterThan(pCambiaria);
  });

  it("I-337 · las tres tarjetas tienen rótulo, número y desglose con la misma forma", async () => {
    findMany.mockResolvedValue([
      respuesta("2026-T4", 4, "SI", 10),
      respuesta("2026-T4", 5, "SI", 8),
      respuesta("2026-T4", 4, "NO", 3),
    ]);
    const salida = await html();
    const ps = [...salida.matchAll(/<p class="([^"]*)">([^<]*)<\/p>/g)].map(
      (m) => ({ clases: m[1].split(" "), texto: m[2] }),
    );
    const desde = ps.findIndex((p) => p.texto === "Facilidad");
    const tarjetas = ps.slice(desde, desde + 8);
    expect(tarjetas.map((p) => p.texto)).toEqual([
      "Facilidad",
      "4,3 de 5",
      "Se lee bien",
      "67%",
      "Sí 2 · Más o menos 0 · No 1",
      "NPS",
      "0",
      "1 promotor · 1 pasivo · 1 detractor",
    ]);
    const rotulo = ["text-base", "font-medium", "text-gray-600"];
    const numero = ["text-3xl", "font-bold", "text-gray-900"];
    const desglose = ["text-base", "text-gray-600"];
    for (const i of [0, 2, 5]) {
      expect(tarjetas[i].clases).toEqual(expect.arrayContaining(rotulo));
    }
    for (const i of [1, 3, 6]) {
      expect(tarjetas[i].clases).toEqual(expect.arrayContaining(numero));
    }
    for (const i of [4, 7]) {
      expect(tarjetas[i].clases).toEqual(expect.arrayContaining(desglose));
      expect(tarjetas[i].clases).not.toContain("font-medium");
    }
  });

  it("I-338 · la facilidad lleva su escala, el porcentaje su valor y el NPS su signo", async () => {
    const ronda = (r: string, f: number[], s: string[], n: number[]) =>
      f.map((x, i) => respuesta(r, x, s[i], n[i]));
    findMany.mockResolvedValue([
      ...ronda("2026-T4", [5, 5, 4], ["SI", "SI", "SI"], [10, 9, 3]),
      ...ronda("2026-T3", [3, 3, 4], ["SI", "NO", "NO"], [10, 8, 3]),
      ...ronda("2026-T2", [2, 2, 2], ["NO", "NO", "NO"], [10, 3, 3]),
    ]);
    const salida = await html();
    const textos = [...salida.matchAll(/<p class="[^"]*">([^<]*)<\/p>/g)].map(
      (m) => m[1],
    );
    const despues = (rotulo: string) =>
      textos.flatMap((t, i) => (t === rotulo ? [textos[i + 1]] : []));
    expect(despues("Facilidad")).toEqual(["4,7 de 5", "3,3 de 5", "2,0 de 5"]);
    expect(despues("Se lee bien")).toEqual(["100%", "33%", "0%"]);
    expect(despues("NPS")).toEqual(["+33", "0", "\u221233"]);

    findMany.mockResolvedValue([
      respuesta("2026-T4", 4, "SI", 3),
      ...Array.from({ length: 300 }, () => respuesta("2026-T4", 4, "SI", 8)),
    ]);
    const cero = [
      ...(await html()).matchAll(/<p class="[^"]*">([^<]*)<\/p>/g),
    ].map((m) => m[1]);
    expect(cero[cero.indexOf("NPS") + 1]).toBe("0");
  });

  it("I-339 · la tarjeta NPS explica la escala después del desglose", async () => {
    findMany.mockResolvedValue([
      respuesta("2026-T4", 4, "SI", 10),
      respuesta("2026-T4", 5, "SI", 8),
      respuesta("2026-T4", 4, "NO", 3),
    ]);
    const salida = await html();
    const desde = salida.indexOf(">NPS</p>");
    expect(desde).toBeGreaterThan(-1);
    const tarjeta = salida.slice(desde, salida.indexOf("</div>", desde));
    const explicacion = tarjeta.match(
      /<p class="([^"]*)">Promotores 9-10 · pasivos 7-8 · detractores 0-6\. Va de \u2212100 a 100\.<\/p>/,
    );
    expect(explicacion).not.toBeNull();
    expect(explicacion![1].split(" ")).toEqual(
      expect.arrayContaining(["text-base", "text-gray-600"]),
    );
    expect(tarjeta.indexOf("1 promotor")).toBeGreaterThan(-1);
    expect(tarjeta.indexOf("1 promotor")).toBeLessThan(
      tarjeta.indexOf("Promotores 9-10"),
    );
  });

  it("I-182 · la ronda más nueva aparece arriba", async () => {
    findMany.mockResolvedValue([
      respuesta("2026-T3", 4, "SI", 9),
      respuesta("2026-T4", 5, "SI", 10),
    ]);
    const salida = await html();
    expect(salida.indexOf("4.\u00BA trimestre de 2026")).toBeGreaterThan(-1);
    expect(salida.indexOf("3.\u00BA trimestre de 2026")).toBeGreaterThan(-1);
    expect(salida.indexOf("4.\u00BA trimestre de 2026")).toBeLessThan(
      salida.indexOf("3.\u00BA trimestre de 2026"),
    );
  });

  it("I-342 · los títulos de ronda dicen el trimestre en castellano y no la clave", async () => {
    findMany.mockResolvedValue([
      respuesta("2026-T1", 4, "SI", 9),
      respuesta("2025-T4", 5, "SI", 10),
    ]);
    const salida = await html();
    const titulos = [...salida.matchAll(/<h2 [^>]*>([^<]*)<\/h2>/g)].map(
      (m) => m[1],
    );
    expect(titulos).toEqual([
      "4.º trimestre de 2026",
      "1.º trimestre de 2026",
      "4.º trimestre de 2025",
    ]);
    expect(salida).not.toContain("2026-T4");
    expect(salida).not.toContain("2026-T1");
    expect(salida).not.toContain("2025-T4");
  });

  it("I-343 · antes del título hay un enlace \u201C← Admin\u201D al panel, en 16 px y gris oscuro", async () => {
    findMany.mockResolvedValue([]);
    const salida = await html();
    const enlace = salida.match(/<a ([^>]*)>([^<]*)<\/a>/);
    expect(enlace).not.toBeNull();
    expect(enlace![2]).toBe("\u2190 Admin");
    expect(enlace![1]).toContain('href="/admin"');
    expect(enlace![1]).toContain('class="text-base text-gray-600"');
    expect(salida.indexOf("<a ")).toBeLessThan(salida.indexOf("<h1"));
  });

  it("I-344 · la pregunta sin comentarios lo dice en gris oscuro y sin lista; la otra los muestra", async () => {
    findMany.mockResolvedValue([
      respuesta("2026-T4", 4, "SI", 10, null, "Más letra"),
      respuesta("2026-T3", 4, "SI", 10, "Los avisos", null),
      respuesta("2026-T2", 4, "SI", 10),
    ]);
    const secciones = (await html()).split("<section").slice(1);
    const mensaje =
      '<p class="text-base text-gray-600">Nadie escribió en esta pregunta</p>';
    const tramos = (seccion: string) => {
      const g = seccion.indexOf(PREGUNTAS_ENCUESTA.gusta);
      const c = seccion.indexOf(PREGUNTAS_ENCUESTA.cambiaria);
      return [seccion.slice(g, c), seccion.slice(c)];
    };
    // 2026-T4: solo "gusta" vacío
    const [gusta4, cambiaria4] = tramos(secciones[0]);
    expect(gusta4).toContain(mensaje);
    expect(gusta4).not.toContain("<ul");
    expect(cambiaria4).not.toContain("Nadie escribió");
    expect(cambiaria4).toContain("<ul");
    expect(cambiaria4).toContain("Más letra");
    // 2026-T3: solo "cambiaría" vacío
    const [gusta3, cambiaria3] = tramos(secciones[1]);
    expect(gusta3).not.toContain("Nadie escribió");
    expect(gusta3).toContain("<ul");
    expect(gusta3).toContain("Los avisos");
    expect(cambiaria3).toContain(mensaje);
    expect(cambiaria3).not.toContain("<ul");
    // 2026-T2: las dos vacías
    const [gusta2, cambiaria2] = tramos(secciones[2]);
    expect(gusta2).toContain(mensaje);
    expect(gusta2).not.toContain("<ul");
    expect(cambiaria2).toContain(mensaje);
    expect(cambiaria2).not.toContain("<ul");
  });

  it("I-345 · un comentario largo sin espacios no desborda: cada comentario lleva break-words", async () => {
    const largo = "x".repeat(80);
    findMany.mockResolvedValue([
      respuesta("2026-T4", 4, "SI", 10, largo, largo),
    ]);
    const salida = await html();
    const g = salida.indexOf(PREGUNTAS_ENCUESTA.gusta);
    const c = salida.indexOf(PREGUNTAS_ENCUESTA.cambiaria);
    for (const tramo of [salida.slice(g, c), salida.slice(c)]) {
      const items = [...tramo.matchAll(/<li [^>]*class="([^"]*)"/g)];
      expect(items).toHaveLength(1);
      expect(items[0][1].split(" ")).toContain("break-words");
    }
  });

  it("I-183 · no muestra el nombre de quien respondió", async () => {
    findMany.mockResolvedValue([
      {
        ...respuesta("2026-T4", 4, "SI", 10, "Los avisos", "Más letra"),
        usuario: { nombre: "Martina", apellido: "Gómez" },
      },
    ]);
    const salida = await html();
    expect(salida).toContain("Los avisos");
    expect(salida).not.toContain("Martina");
    expect(salida).not.toContain("Gómez");
    const consulta = JSON.stringify(findMany.mock.calls[0][0]);
    expect(consulta).not.toContain("usuario");
  });

  it("I-184 · los comentarios se muestran como texto, sin interpretar HTML", async () => {
    findMany.mockResolvedValue([
      respuesta("2026-T4", 4, "SI", 10, "<img src=x onerror=alert(1)>"),
    ]);
    const salida = await html();
    expect(salida).toContain("&lt;img");
    expect(salida).not.toContain("<img src=x");
  });

  it("I-185 · sin sesión va a /login y no lee las respuestas", async () => {
    auth.mockResolvedValue(null);
    await expect(AdminEncuestaPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/login");
    expect(findMany).not.toHaveBeenCalled();
  });

  it("I-186 · un VECINO va a / y no lee las respuestas", async () => {
    auth.mockResolvedValue({ user: { id: "2", role: "VECINO" } });
    await expect(AdminEncuestaPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/");
    expect(findMany).not.toHaveBeenCalled();
  });

  it("I-188 · sin respuestas muestra la ronda actual vacía, sin NaN", async () => {
    findMany.mockResolvedValue([]);
    const salida = await html();
    expect(salida).toContain("4.\u00BA trimestre de 2026");
    expect(salida).toContain("Todavía no hay respuestas en esta ronda");
    expect(salida).not.toContain("NaN");
  });

  it("I-189 · el mensaje de vacío es solo de la ronda actual, no de las que tienen respuestas", async () => {
    findMany.mockResolvedValue([
      respuesta("2026-T3", 4, "SI", 9),
      respuesta("2026-T3", 5, "SI", 10),
    ]);
    const salida = await html();
    const mensaje = "Todavía no hay respuestas en esta ronda";
    const t4 = salida.indexOf("4.\u00BA trimestre de 2026");
    const t3 = salida.indexOf("3.\u00BA trimestre de 2026");
    expect(salida.split(mensaje)).toHaveLength(2);
    expect(t4).toBeGreaterThan(-1);
    expect(t3).toBeGreaterThan(t4);
    expect(salida.indexOf(mensaje)).toBeGreaterThan(t4);
    expect(salida.indexOf(mensaje)).toBeLessThan(t3);
    expect(salida.slice(t3)).toContain("2 respuestas");
    expect(salida.slice(t3)).not.toContain(mensaje);
  });

  it("I-340 · el mensaje de ronda vacía va en gris oscuro, no en text-gray-500", async () => {
    findMany.mockResolvedValue([]);
    const salida = await html();
    const m = salida.match(
      /<p class="([^"]*)">Todavía no hay respuestas en esta ronda<\/p>/,
    );
    expect(m).not.toBeNull();
    const clases = m![1].split(" ");
    expect(clases).toContain("text-gray-600");
    expect(clases).not.toContain("text-gray-500");
  });

  it.each(["REFERENTE_MANZANA", "SEGURIDAD", "TESORERO"])(
    "I-187 · el rol %s va a / y no lee las respuestas",
    async (role) => {
      auth.mockResolvedValue({ user: { id: "3", role } });
      await expect(AdminEncuestaPage()).rejects.toThrow("NEXT_REDIRECT");
      expect(redirect).toHaveBeenCalledWith("/");
      expect(findMany).not.toHaveBeenCalled();
    },
  );

  it("I-341 · el desglose de Se lee bien cuenta cada opción por separado", async () => {
    findMany.mockResolvedValue([
      respuesta("2026-T4", 4, "SI", 10),
      respuesta("2026-T4", 4, "MAS_O_MENOS", 8),
      respuesta("2026-T4", 4, "MAS_O_MENOS", 8),
      respuesta("2026-T4", 4, "NO", 3),
      respuesta("2026-T4", 4, "NO", 3),
      respuesta("2026-T4", 4, "NO", 3),
    ]);
    const salida = await html();
    expect(salida).toContain(">Sí 1 · Más o menos 2 · No 3<");
  });

  it("I-192 · los textos van en singular o plural según el número", async () => {
    findMany.mockResolvedValue([
      respuesta("2026-T4", 4, "SI", 10),
      respuesta("2026-T4", 4, "SI", 9),
      respuesta("2026-T4", 4, "NO", 3),
    ]);
    expect(await html()).toContain("2 promotores · 0 pasivos · 1 detractor");
    findMany.mockResolvedValue([respuesta("2026-T4", 4, "SI", 10)]);
    const salida = await html();
    expect(salida).toContain("1 respuesta");
    expect(salida).not.toContain("1 respuestas");
  });

  it("I-193 · muestra el NPS calculado y todos los comentarios", async () => {
    findMany.mockResolvedValue([
      respuesta("2026-T4", 4, "SI", 10, "Los avisos"),
      respuesta("2026-T4", 4, "SI", 9, "El mapa"),
      respuesta("2026-T4", 4, "SI", 3),
    ]);
    const salida = await html();
    expect(salida).toMatch(/NPS<\/p><p[^>]*>\+33<\/p>/);
    expect(salida).toContain("Los avisos");
    expect(salida).toContain("El mapa");
  });
});
