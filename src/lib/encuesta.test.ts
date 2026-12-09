import { describe, expect, it } from "vitest";
import { etiquetaRonda, resultadosRonda, rondaActual } from "@/lib/encuesta";
import type { RespuestaRonda } from "@/lib/encuesta";

describe("rondaActual", () => {
  it("U-84 · 2026-11-20 es el trimestre 4 de 2026", () => {
    expect(rondaActual(new Date("2026-11-20T15:00:00Z"))).toBe("2026-T4");
  });

  it("U-85 · el borde del trimestre se decide en hora de Córdoba, no en UTC ni en la del proceso", () => {
    const tzOriginal = process.env.TZ;
    process.env.TZ = "UTC";
    try {
      // 31/3 23:59 en Córdoba
      expect(rondaActual(new Date("2026-04-01T02:59:00Z"))).toBe("2026-T1");
      // 1/4 00:00 en Córdoba
      expect(rondaActual(new Date("2026-04-01T03:00:00Z"))).toBe("2026-T2");
    } finally {
      if (tzOriginal === undefined) delete process.env.TZ;
      else process.env.TZ = tzOriginal;
    }
  });

  it("U-86 · el cambio de año se decide en hora de Córdoba: 31/12 23:30 es 2025-T4", () => {
    const tzOriginal = process.env.TZ;
    process.env.TZ = "UTC";
    try {
      // 31/12/2025 23:30 en Córdoba
      expect(rondaActual(new Date("2026-01-01T02:30:00Z"))).toBe("2025-T4");
    } finally {
      if (tzOriginal === undefined) delete process.env.TZ;
      else process.env.TZ = tzOriginal;
    }
  });
});

const resp = (o: Partial<RespuestaRonda> = {}): RespuestaRonda => ({
  facilidad: 3,
  seLee: "SI",
  nps: 8,
  gusta: null,
  cambiaria: null,
  ...o,
});

describe("etiquetaRonda", () => {
  it.each([
    ["2026-T1", "1.\u00BA trimestre de 2026"],
    ["2026-T2", "2.\u00BA trimestre de 2026"],
    ["2026-T3", "3.\u00BA trimestre de 2026"],
    ["2025-T4", "4.\u00BA trimestre de 2025"],
  ])("%s se nombra %s", (ronda, etiqueta) => {
    expect(etiquetaRonda(ronda)).toBe(etiqueta);
  });
});

describe("resultadosRonda", () => {
  it("U-95 la facilidad se redondea a un decimal y siempre lo muestra", () => {
    const a = resultadosRonda(
      [1, 2, 2].map((facilidad) => resp({ facilidad })),
    );
    const b = resultadosRonda([4, 4].map((facilidad) => resp({ facilidad })));
    expect(a.facilidad).toBe("1,7");
    expect(b.facilidad).toBe("4,0");
  });

  it("U-96 cuenta promotores, pasivos y detractores y calcula el NPS", () => {
    const r = resultadosRonda([10, 9, 8, 6, 0].map((nps) => resp({ nps })));
    expect(r.promotores).toBe(2);
    expect(r.pasivos).toBe(1);
    expect(r.detractores).toBe(2);
    expect(r.nps).toBe("0");
  });

  it("U-97 el 7 es pasivo y el 6 es detractor", () => {
    const siete = resultadosRonda([resp({ nps: 7 })]);
    expect(siete.pasivos).toBe(1);
    expect(siete.nps).toBe("0");
    const seis = resultadosRonda([resp({ nps: 6 })]);
    expect(seis.detractores).toBe(1);
    expect(seis.nps).toBe("-100");
  });

  it("U-98 el NPS se redondea una sola vez, al final", () => {
    const a = resultadosRonda([10, 10, 0].map((nps) => resp({ nps })));
    const b = resultadosRonda([10, 10, 7].map((nps) => resp({ nps })));
    expect(a.nps).toBe("33");
    expect(b.nps).toBe("67");
  });

  it("U-101 un NPS negativo que redondea a cero se muestra 0, no -0", () => {
    const respuestas = [
      ...Array.from({ length: 100 }, () => resp({ nps: 10 })),
      ...Array.from({ length: 101 }, () => resp({ nps: 0 })),
    ];
    expect(resultadosRonda(respuestas).nps).toBe("0");
  });

  it("U-99 se lee bien cuenta solo los Sí", () => {
    const r = resultadosRonda(
      ["SI", "SI", "MAS_O_MENOS", "NO"].map((seLee) => resp({ seLee })),
    );
    expect(r.seLeePct).toBe("50%");
    expect(r.seLee).toEqual({ si: 2, masOMenos: 1, no: 1 });
  });

  it("U-100 los comentarios dejan afuera los vacíos", () => {
    const r = resultadosRonda([
      resp({ gusta: "Los avisos" }),
      resp({ gusta: null }),
      resp({ gusta: "El mapa" }),
    ]);
    expect(r.gusta).toEqual(["Los avisos", "El mapa"]);
    expect(r.cambiaria).toEqual([]);
  });
});
