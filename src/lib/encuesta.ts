const TZ = "America/Argentina/Cordoba";

/** Ronda de la encuesta: trimestre calendario en hora de Córdoba, ej. "2026-T4". */
export function rondaActual(ahora = new Date()): string {
  const anio = ahora.toLocaleDateString("en-CA", { timeZone: TZ }).slice(0, 4);
  const mes = Number(
    ahora.toLocaleDateString("en-CA", { timeZone: TZ }).slice(5, 7),
  );
  return `${anio}-T${Math.ceil(mes / 3)}`;
}

/** Nombre de la ronda para mostrar: "2026-T4" → "4.º trimestre de 2026". */
export function etiquetaRonda(ronda: string): string {
  const [anio, trimestre] = ronda.split("-T");
  return `${trimestre}.\u00BA trimestre de ${anio}`;
}

export const PREGUNTAS_ENCUESTA = {
  intro: "¿Nos contás cómo te va con la app? Son 5 preguntas",
  facilidad: "¿Qué tan fácil te resulta usar la app?",
  seLee: "¿Se leen bien los textos y botones?",
  nps: "Del 0 al 10, ¿cuánto se la recomendarías a un vecino?",
  gusta: "¿Qué es lo que más te gusta?",
  cambiaria: "Si pudieras cambiar o agregar una sola cosa, ¿cuál sería?",
} as const;

export const OPCIONES_SE_LEE = [
  ["SI", "Sí"],
  ["MAS_O_MENOS", "Más o menos"],
  ["NO", "No"],
] as const;

export type RespuestaRonda = {
  facilidad: number;
  seLee: string;
  nps: number;
  gusta: string | null;
  cambiaria: string | null;
};

const entero = (n: number) => (Math.round(n) + 0).toLocaleString("es-AR");

/** Números de una ronda a partir de sus respuestas (función pura). */
export function resultadosRonda(respuestas: RespuestaRonda[]) {
  const total = respuestas.length;
  const facilidad = (
    respuestas.reduce((s, r) => s + r.facilidad, 0) / total
  ).toLocaleString("es-AR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const cuenta = (clave: string) =>
    respuestas.filter((r) => r.seLee === clave).length;
  const si = cuenta("SI");
  const promotores = respuestas.filter((r) => r.nps >= 9).length;
  const detractores = respuestas.filter((r) => r.nps <= 6).length;
  return {
    total,
    facilidad,
    seLeePct: `${entero((si / total) * 100)}%`,
    seLee: { si, masOMenos: cuenta("MAS_O_MENOS"), no: cuenta("NO") },
    nps: entero(((promotores - detractores) / total) * 100),
    promotores,
    pasivos: total - promotores - detractores,
    detractores,
    gusta: respuestas.flatMap((r) => (r.gusta ? [r.gusta] : [])),
    cambiaria: respuestas.flatMap((r) => (r.cambiaria ? [r.cambiaria] : [])),
  };
}
