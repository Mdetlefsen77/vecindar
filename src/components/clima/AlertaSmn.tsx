import { unstable_cache } from "next/cache";
import { BARRIO_CENTER } from "@/lib/barrio/constantes";
import { puntoEnPoligono } from "@/lib/barrio/geometria";

const INDICE = "https://ssl.smn.gob.ar/CAP/AR.php";
const URL_CAP =
  /^https:\/\/ssl\.smn\.gob\.ar\/feeds\/CAP\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.xml$/;
const MAX_PEDIDOS = 8;
const PLAZO_MS = 8000;
const TRAMO_MS = 10 * 60 * 1000;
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
  }).format(fecha);
  return `el ${nombre} a las ${hora(fecha)}`;
};

const etiqueta = (xml: string, nombre: string) =>
  xml.match(
    new RegExp(`<(?:cap:)?${nombre}>([^<]*)</(?:cap:)?${nombre}>`),
  )?.[1] ?? "";

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">" };

const decodificar = (texto: string) =>
  texto.replace(
    /&(?:#x([0-9A-Fa-f]+)|#(\d+)|(amp|lt|gt));/g,
    (_, hex, dec, nombre) =>
      nombre
        ? ENTIDADES[nombre]!
        : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dec)),
  );

const evento = (xml: string) => {
  try {
    return decodificar(etiqueta(xml, "event")).toLowerCase();
  } catch {
    return "";
  }
};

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
const REEMPLAZAN = ["Alert", "Update", "Cancel"];

const leer = (xml: string) => ({
  status: etiqueta(xml, "status"),
  msgType: etiqueta(xml, "msgType"),
  identifier: etiqueta(xml, "identifier"),
  references: etiqueta(xml, "references").split(/\s+/).filter(Boolean),
  nivel: Object.hasOwn(NIVELES, etiqueta(xml, "severity"))
    ? NIVELES[etiqueta(xml, "severity")]
    : undefined,
  evento: evento(xml),
  inicio: new Date(etiqueta(xml, "onset") || etiqueta(xml, "sent")),
  fin: new Date(etiqueta(xml, "expires")),
  poligonos: [...xml.matchAll(/<(?:cap:)?polygon>([^<]*)<\/(?:cap:)?polygon>/g)]
    .map((m) =>
      m[1]!
        .trim()
        .split(/\s+/)
        .map((par) => par.split(",").map(Number) as [number, number]),
    )
    .filter((p) =>
      p.every((par) => par.length === 2 && par.every(Number.isFinite)),
    ),
});

type Alerta = ReturnType<typeof leer>;

const alcanzan = (a: Alerta) =>
  a.status === "Actual" &&
  MSG_TYPES.includes(a.msgType) &&
  !!a.nivel &&
  !!a.evento &&
  !isNaN(a.inicio.getTime()) &&
  a.poligonos.some((p) => puntoEnPoligono(BARRIO_CENTER, p));

const vigente = (a: Alerta) => {
  const ahora = new Date();
  if (!(a.fin > ahora)) return false;
  return dia(a.inicio) <= dia(new Date(ahora.getTime() + DIA_MS));
};

async function bajar() {
  const corte = new AbortController();
  const timer = setTimeout(() => corte.abort(), PLAZO_MS);
  try {
    return await bajarConPlazo(corte.signal);
  } finally {
    clearTimeout(timer);
  }
}

async function bajarConPlazo(signal: AbortSignal) {
  const respuesta = await fetch(INDICE, { redirect: "error", signal });
  if (!respuesta.ok) throw new Error(`índice SMN: ${respuesta.status}`);
  const indice = await respuesta.text();
  if (!indice.includes("<rss")) throw new Error("índice SMN: no es RSS");
  const urls = [...indice.matchAll(/<link>([^<]*)<\/link>/g)]
    .map((m) => m[1]!)
    .filter((url) => URL_CAP.test(url));
  const xmls: string[] = [];
  let fallas = 0;
  let siguiente = 0;
  await Promise.all(
    Array.from({ length: Math.min(MAX_PEDIDOS, urls.length) }, async () => {
      while (siguiente < urls.length) {
        const i = siguiente++;
        try {
          const alerta = await fetch(urls[i]!, { redirect: "error", signal });
          if (!alerta.ok) {
            fallas++;
            continue;
          }
          xmls[i] = await alerta.text();
        } catch (e) {
          if (signal.aborted) throw e;
          fallas++;
        }
      }
    }),
  );
  const alertas = xmls.filter((x) => x !== undefined).map(leer);
  const reemplazadas = new Set(
    alertas
      .filter((a) => a.status === "Actual" && REEMPLAZAN.includes(a.msgType))
      .flatMap((a) => a.references),
  );
  const alcanzadas = alertas.filter(
    (a) => !reemplazadas.has(a.identifier) && alcanzan(a),
  );
  if (fallas && !alcanzadas.some(vigente))
    throw new Error(`alertas SMN: ${fallas} sin responder`);
  return { alertas: alcanzadas, fallas };
}

const enCurso = new Map<string, Promise<Awaited<ReturnType<typeof bajar>>>>();

function alertasGuardadas(...extra: string[]) {
  const tramo = String(Math.floor(Date.now() / TRAMO_MS));
  const claves = ["alerta-smn-fallas", tramo, ...extra];
  const clave = claves.join();
  let bajada = enCurso.get(clave);
  if (!bajada) {
    bajada = unstable_cache(bajar, claves)();
    enCurso.set(clave, bajada);
    const soltar = () => enCurso.delete(clave);
    bajada.then(soltar, soltar);
  }
  return bajada;
}

const vigentes = ({ alertas }: Awaited<ReturnType<typeof bajar>>) =>
  alertas
    .map((a) => ({ ...a, inicio: new Date(a.inicio), fin: new Date(a.fin) }))
    .filter(vigente);

export async function AlertaSmn() {
  let mostrables: ReturnType<typeof vigentes>;
  try {
    let guardadas = await alertasGuardadas();
    mostrables = vigentes(guardadas);
    for (let n = 1; guardadas.fallas && !mostrables.length; n++) {
      guardadas = await alertasGuardadas(String(n));
      mostrables = vigentes(guardadas);
    }
  } catch (e) {
    console.error("AlertaSmn: no se pudo bajar el índice", e);
    return null;
  }
  const [alerta] = mostrables.sort(
    (a, b) =>
      b.nivel!.peso - a.nivel!.peso ||
      a.inicio.getTime() - b.inicio.getTime() ||
      b.fin.getTime() - a.fin.getTime(),
  );
  if (!alerta) return null;
  const { nivel, evento, inicio, fin } = alerta;
  const ahora = new Date();
  const horario =
    inicio <= ahora
      ? `Hasta ${cuando(fin, ahora)}`
      : `Desde ${cuando(inicio, ahora)} hasta ${cuando(fin, ahora)}`;

  return (
    <div
      role="status"
      className={`flex items-center gap-3 rounded-2xl border ${nivel!.clases} px-4 py-3 min-h-[60px]`}
    >
      <span aria-hidden="true" className="text-3xl leading-none">
        ⚠️
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-lg font-bold leading-snug">
          Alerta {nivel!.palabra} por {evento}
        </span>
        <span className="block text-base">{horario}</span>
        <span className="block text-base">
          Fuente: Servicio Meteorológico Nacional
        </span>
      </span>
    </div>
  );
}
