import type { PinClima } from "@/components/clima/MapaReportes";

export function estadoDelCielo(
  codigo: number,
): { texto: string; icono: string } | null {
  if (codigo === 0) return { texto: "Despejado", icono: "☀️" };
  if (codigo === 1) return { texto: "Mayormente despejado", icono: "🌤️" };
  if (codigo === 2) return { texto: "Parcialmente nublado", icono: "⛅" };
  if (codigo === 3) return { texto: "Nublado", icono: "☁️" };
  if (codigo === 45 || codigo === 48) return { texto: "Niebla", icono: "🌫️" };
  if (codigo >= 51 && codigo <= 57) return { texto: "Llovizna", icono: "🌦️" };
  if ((codigo >= 61 && codigo <= 67) || (codigo >= 80 && codigo <= 82))
    return { texto: "Lluvia", icono: "🌧️" };
  if ((codigo >= 71 && codigo <= 77) || codigo === 85 || codigo === 86)
    return { texto: "Nieve", icono: "🌨️" };
  if (codigo >= 95 && codigo <= 99) return { texto: "Tormenta", icono: "⛈️" };
  return null;
}

// Fondo de las tarjetas según el cielo. Todos son lo bastante oscuros para el
// texto blanco (contraste 4.5:1 o más) y ninguno es rojo: ese color es de las
// emergencias. Las clases van completas para que Tailwind las encuentre.
const FONDO_POR_DEFECTO = "bg-gradient-to-br from-sky-700 to-blue-700";
const FONDOS: Record<string, string> = {
  Despejado: FONDO_POR_DEFECTO,
  "Mayormente despejado": FONDO_POR_DEFECTO,
  "Parcialmente nublado": "bg-gradient-to-br from-sky-700 to-slate-600",
  Nublado: "bg-gradient-to-br from-slate-600 to-slate-700",
  Niebla: "bg-gradient-to-br from-slate-600 to-gray-700",
  Llovizna: "bg-gradient-to-br from-blue-700 to-slate-700",
  Lluvia: "bg-gradient-to-br from-blue-800 to-slate-800",
  Nieve: "bg-gradient-to-br from-cyan-800 to-slate-700",
  Tormenta: "bg-gradient-to-br from-indigo-800 to-slate-900",
};

export function fondoDelCielo(estado: { texto: string } | null): string {
  return (estado && FONDOS[estado.texto]) ?? FONDO_POR_DEFECTO;
}

// Color de clima fuera de las secciones del menú: celeste, como el cielo.
// Clases completas para que Tailwind las encuentre.
export const COLOR_CLIMA = {
  chip: "bg-sky-100 text-sky-700",
  enlace: "text-sky-800",
  foco: "focus-visible:ring-sky-300",
};

export function nombreDelDia(fecha: string): string {
  const texto = new Date(fecha).toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export type ClimaFuerte = { titulo: string; consejo: string; icono: string };

type DailyClima = {
  weather_code?: unknown[];
  wind_gusts_10m_max?: unknown[];
  temperature_2m_max?: unknown[];
};

function climaFuerteDelDia(
  daily: DailyClima,
  dia: number,
  cuando: string,
): ClimaFuerte | null {
  const codigo = daily.weather_code?.[dia];
  if (codigo === 96 || codigo === 99) {
    return {
      titulo: `Granizo ${cuando}`,
      icono: "🧊",
      consejo: "Guardá el auto bajo techo",
    };
  }
  if (typeof codigo === "number" && codigo >= 95 && codigo <= 98) {
    return {
      titulo: `Tormenta ${cuando}`,
      icono: "⛈️",
      consejo: "Entrá las cosas de afuera",
    };
  }
  const rafagas = daily.wind_gusts_10m_max?.[dia];
  if (Number.isFinite(rafagas) && (rafagas as number) >= 60) {
    return {
      titulo: `Viento fuerte ${cuando}`,
      icono: "💨",
      consejo: "Asegurá lo que se pueda volar",
    };
  }
  const maxima = daily.temperature_2m_max?.[dia];
  if (Number.isFinite(maxima) && Math.round(maxima as number) >= 38) {
    return {
      titulo: `Calor extremo ${cuando}`,
      icono: "🌡️",
      consejo: "Tomá agua y evitá el sol del mediodía",
    };
  }
  return null;
}

export function climaFuerte(daily: DailyClima): ClimaFuerte | null {
  return (
    climaFuerteDelDia(daily, 0, "hoy") ?? climaFuerteDelDia(daily, 1, "mañana")
  );
}

const SECTORES_VIENTO = [
  "norte",
  "noreste",
  "este",
  "sureste",
  "sur",
  "suroeste",
  "oeste",
  "noroeste",
];

export function direccionDelViento(grados: number | null): string | null {
  if (grados === null || !(grados >= 0 && grados <= 360)) return null;
  return SECTORES_VIENTO[Math.round(grados / 45) % 8];
}

export function categoriaDelUv(
  uv: number | null,
): { valor: number; categoria: string } | null {
  if (uv === null || !(uv >= 0)) return null;
  const valor = Math.round(uv);
  const categoria =
    valor <= 2
      ? "bajo"
      : valor <= 5
        ? "moderado"
        : valor <= 7
          ? "alto"
          : valor <= 10
            ? "muy alto"
            : "extremo";
  return { valor, categoria };
}

export function lluviaCaida(
  hourly: { time: string[]; precipitation: unknown[] },
  ahora: string,
): number | null {
  const pasadas = hourly.precipitation.filter(
    (_, i) => hourly.time[i] <= ahora,
  );
  if (!pasadas.every((v) => Number.isFinite(v))) return null;
  return (pasadas as number[]).reduce((a, b) => a + b, 0);
}

export function esHoraDeOpenMeteo(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v);
}

export const TIPO_REPORTE_CLIMA: Record<
  "GRANIZO" | "LLUVIA_FUERTE" | "VIENTO_FUERTE" | "CALLE_ANEGADA",
  { label: string; emoji: string }
> = {
  GRANIZO: { label: "Granizo", emoji: "🧊" },
  LLUVIA_FUERTE: { label: "Lluvia fuerte", emoji: "🌧️" },
  VIENTO_FUERTE: { label: "Viento fuerte", emoji: "💨" },
  CALLE_ANEGADA: { label: "Calle anegada", emoji: "🌊" },
};

// El detalle en una sola línea y con 140 caracteres como mucho (grafemas, para no partir un emoji).
function cuerpoDelPush(detalle: string | null) {
  const limpio = (detalle ?? "").replace(/[\s\p{Cc}]+/gu, " ").trim();
  if (!limpio) return "Lo reportó un vecino. Tocá para ver dónde.";
  const grafemas = Array.from(
    new Intl.Segmenter().segment(limpio),
    (g) => g.segment,
  );
  return grafemas.length > 140 ? `${grafemas.slice(0, 139).join("")}…` : limpio;
}

// La notificación que le llega al barrio cuando reportan el clima.
export function pushDeReporte(r: {
  id: number;
  tipo: keyof typeof TIPO_REPORTE_CLIMA;
  detalle: string | null;
}) {
  const { emoji, label } = TIPO_REPORTE_CLIMA[r.tipo];
  return {
    title: `${emoji} ${label} en el barrio`,
    body: cuerpoDelPush(r.detalle),
    url: `/clima#reporte-${r.id}`,
    tag: `clima-${r.tipo}`,
  };
}

// Un reporte se ve por 24 horas (24 h justas ya no).
export function filtroReportesVigentes(ahora: number) {
  return { createdAt: { gt: new Date(ahora - 24 * 3_600_000) } };
}

// Lo que reciben los mapas: campo por campo, para que no viaje el autor.
export function pinDeReporte(r: PinClima): PinClima {
  return {
    id: r.id,
    tipo: r.tipo,
    detalle: r.detalle,
    imagenes: r.imagenes,
    latitud: r.latitud,
    longitud: r.longitud,
    createdAt: r.createdAt,
  };
}
