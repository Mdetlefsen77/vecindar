const INDICE = "https://ssl.smn.gob.ar/CAP/AR.php";

const hora = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Cordoba",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));

const etiqueta = (xml: string, nombre: string) =>
  xml.match(new RegExp(`<${nombre}>([^<]*)</${nombre}>`))?.[1] ?? "";

const NIVELES: Record<string, { palabra: string; clases: string }> = {
  Moderate: {
    palabra: "amarilla",
    clases: "border-amber-300 bg-amber-50 text-amber-900",
  },
  Severe: {
    palabra: "naranja",
    clases: "border-orange-300 bg-orange-50 text-orange-900",
  },
  Extreme: {
    palabra: "roja",
    clases: "border-red-300 bg-red-50 text-red-900",
  },
};

export async function AlertaSmn() {
  const indice = await (await fetch(INDICE)).text();
  const url = indice.match(/<link>([^<]*)<\/link>/)![1]!;
  const xml = await (await fetch(url)).text();
  const nivel = NIVELES[etiqueta(xml, "severity")];
  if (!nivel) return null;
  const evento = etiqueta(xml, "event").toLowerCase();

  return (
    <div
      role="status"
      className={`rounded-2xl border ${nivel.clases} px-4 py-3`}
    >
      <span className="block text-lg font-bold leading-snug">
        Alerta {nivel.palabra} por {evento}
      </span>
      <span className="block text-base">
        Desde hoy a las {hora(etiqueta(xml, "onset"))} hasta mañana a las{" "}
        {hora(etiqueta(xml, "expires"))}
      </span>
      <span className="block text-base">
        Fuente: Servicio Meteorológico Nacional
      </span>
    </div>
  );
}
