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

export async function AlertaSmn() {
  const indice = await (await fetch(INDICE)).text();
  const url = indice.match(/<link>([^<]*)<\/link>/)![1]!;
  const xml = await (await fetch(url)).text();
  const evento = etiqueta(xml, "event").toLowerCase();

  return (
    <div
      role="status"
      className="rounded-2xl border border-orange-300 bg-orange-50 text-orange-900 px-4 py-3"
    >
      <span className="block text-lg font-bold leading-snug">
        Alerta naranja por {evento}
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
