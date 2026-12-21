import { BARRIO_CENTER } from "@/lib/barrio/constantes";
import { puntoEnPoligono } from "@/lib/barrio/geometria";

const INDICE = "https://ssl.smn.gob.ar/CAP/AR.php";
const ZONA = "America/Argentina/Cordoba";

const hora = (fecha: Date) =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: ZONA,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(fecha);

const DIA_MS = 24 * 60 * 60 * 1000;

const dia = (fecha: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(fecha);

const cuando = (fecha: Date, ahora: Date) => {
  const d = dia(fecha);
  if (d === dia(ahora)) return `hoy a las ${hora(fecha)}`;
  if (d === dia(new Date(ahora.getTime() + DIA_MS)))
    return `mañana a las ${hora(fecha)}`;
  const nombre = new Intl.DateTimeFormat("es-AR", {
    timeZone: ZONA,
    weekday: "long",
    day: "numeric",
  })
    .format(fecha)
    .replace(",", "");
  return `el ${nombre} a las ${hora(fecha)}`;
};

const etiqueta = (xml: string, nombre: string) =>
  xml.match(
    new RegExp(`<(?:cap:)?${nombre}>([^<]*)</(?:cap:)?${nombre}>`),
  )?.[1] ?? "";

const inicioDe = (xml: string) =>
  etiqueta(xml, "onset") || etiqueta(xml, "sent");

const NIVELES: Record<
  string,
  { peso: number; palabra: string; clases: string }
> = {
  Moderate: {
    peso: 1,
    palabra: "amarilla",
    clases: "border-amber-300 bg-amber-50 text-amber-900",
  },
  Severe: {
    peso: 2,
    palabra: "naranja",
    clases: "border-orange-300 bg-orange-50 text-orange-900",
  },
  Extreme: {
    peso: 3,
    palabra: "roja",
    clases: "border-red-300 bg-red-50 text-red-900",
  },
};

const MSG_TYPES = ["Alert", "Update"];

const vale = (xml: string) => {
  if (etiqueta(xml, "status") !== "Actual") return false;
  if (!MSG_TYPES.includes(etiqueta(xml, "msgType"))) return false;
  if (!NIVELES[etiqueta(xml, "severity")]) return false;
  const poligonos = [
    ...xml.matchAll(/<(?:cap:)?polygon>([^<]*)<\/(?:cap:)?polygon>/g),
  ].map((m) =>
    m[1]!
      .trim()
      .split(/\s+/)
      .map((par) => par.split(",").map(Number) as [number, number]),
  );
  if (!poligonos.some((p) => puntoEnPoligono(BARRIO_CENTER, p))) return false;
  const ahora = new Date();
  const inicio = new Date(inicioDe(xml));
  const fin = new Date(etiqueta(xml, "expires"));
  if (!(fin > ahora)) return false;
  return dia(inicio) <= dia(new Date(ahora.getTime() + DIA_MS));
};

const REEMPLAZAN = ["Alert", "Update", "Cancel"];

export async function AlertaSmn() {
  const indice = await (await fetch(INDICE)).text();
  const urls = [...indice.matchAll(/<link>([^<]*)<\/link>/g)].map((m) => m[1]!);
  const xmls = await Promise.all(
    urls.map(async (url) => (await fetch(url)).text()),
  );
  const reemplazadas = new Set(
    xmls
      .filter(
        (x) =>
          etiqueta(x, "status") === "Actual" &&
          REEMPLAZAN.includes(etiqueta(x, "msgType")),
      )
      .flatMap((x) => etiqueta(x, "references").split(/\s+/)),
  );
  const [xml] = xmls
    .filter((x) => !reemplazadas.has(etiqueta(x, "identifier")) && vale(x))
    .sort(
      (a, b) =>
        NIVELES[etiqueta(b, "severity")]!.peso -
          NIVELES[etiqueta(a, "severity")]!.peso ||
        Date.parse(inicioDe(a)) - Date.parse(inicioDe(b)) ||
        Date.parse(etiqueta(b, "expires")) - Date.parse(etiqueta(a, "expires")),
    );
  if (!xml) return null;
  const nivel = NIVELES[etiqueta(xml, "severity")]!;
  const ahora = new Date();
  const inicio = new Date(inicioDe(xml));
  const fin = new Date(etiqueta(xml, "expires"));
  const horario =
    inicio <= ahora
      ? `Hasta ${cuando(fin, ahora)}`
      : `Desde ${cuando(inicio, ahora)} hasta ${cuando(fin, ahora)}`;
  const evento = etiqueta(xml, "event").toLowerCase();

  return (
    <div
      role="status"
      className={`rounded-2xl border ${nivel.clases} px-4 py-3`}
    >
      <span className="block text-lg font-bold leading-snug">
        Alerta {nivel.palabra} por {evento}
      </span>
      <span className="block text-base">{horario}</span>
      <span className="block text-base">
        Fuente: Servicio Meteorológico Nacional
      </span>
    </div>
  );
}
