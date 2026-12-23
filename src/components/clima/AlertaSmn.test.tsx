import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AlertaSmn } from "@/components/clima/AlertaSmn";

const almacen = new Map<string, string>();
vi.mock("next/cache", () => ({
  unstable_cache:
    <T,>(fn: () => Promise<T>, claves: string[]) =>
    async () => {
      const clave = JSON.stringify(claves);
      if (almacen.has(clave)) return JSON.parse(almacen.get(clave)!) as T;
      const valor = await fn();
      almacen.set(clave, JSON.stringify(valor));
      return valor;
    },
}));

const INDICE = "https://ssl.smn.gob.ar/CAP/AR.php";
const URL_ALERTA =
  "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/tormenta.xml";

const DENTRO =
  "-31.40,-64.40 -31.40,-64.15 -31.60,-64.15 -31.60,-64.40 -31.40,-64.40";
const OTRA_ZONA =
  "-34.40,-58.40 -34.40,-58.15 -34.60,-58.15 -34.60,-58.40 -34.40,-58.40";

const rss = (urls: string[]) =>
  `<?xml version="1.0"?><rss version="2.0"><channel>${urls
    .map((u) => `<item><link>${u}</link></item>`)
    .join("")}</channel></rss>`;

const cap = (o: {
  severity: string;
  event: string;
  onset: string;
  expires: string;
  polygons?: string[];
  status?: string;
  msgType?: string;
  identifier?: string;
  references?: string;
}) =>
  `<?xml version="1.0"?><alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
<identifier>${o.identifier ?? "x.1"}</identifier><status>${o.status ?? "Actual"}</status><msgType>${o.msgType ?? "Alert"}</msgType>${o.references === undefined ? "" : `<references>${o.references}</references>`}
<info><event>${o.event}</event><severity>${o.severity}</severity>
<onset>${o.onset}</onset><expires>${o.expires}</expires>
<area>${(o.polygons ?? [DENTRO]).map((p) => `<polygon>${p}</polygon>`).join("")}</area>
</info></alert>`;

function stubFetch(mapa: Record<string, string>) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const cuerpo = mapa[url];
      return cuerpo === undefined
        ? new Response("no", { status: 404 })
        : new Response(cuerpo, { status: 200 });
    }),
  );
}

beforeEach(() => {
  almacen.clear();
  process.env.TZ = "UTC";
  vi.useFakeTimers();
  // 2026-12-21 13:00 en Córdoba
  vi.setSystemTime(new Date("2026-12-21T16:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("AlertaSmn", () => {
  it("I-392 · cartel de una alerta Severe de tormentas que contiene al barrio", async () => {
    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T15:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
      }),
    });

    const html = renderToStaticMarkup(await AlertaSmn());

    expect(html).toContain('role="status"');
    expect(html).toMatch(/<[^>]*text-lg[^>]*>Alerta naranja por tormentas</);
    expect(html).toMatch(
      /<[^>]*text-base[^>]*>Desde hoy a las 15:00 hasta mañana a las 08:59</,
    );
    expect(html).toMatch(
      /<[^>]*text-base[^>]*>Fuente: Servicio Meteorológico Nacional</,
    );
  });

  const alertaDe = (severity: string) =>
    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity,
        event: "Tormentas",
        onset: "2026-12-21T15:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
      }),
    });

  it.each([
    ["Moderate", "amarilla", "border-amber-300 bg-amber-50 text-amber-900"],
    ["Severe", "naranja", "border-orange-300 bg-orange-50 text-orange-900"],
    ["Extreme", "roja", "border-red-300 bg-red-50 text-red-900"],
  ])(
    "I-393 · %s se ve como alerta %s con sus clases",
    async (severity, palabra, clases) => {
      alertaDe(severity);

      const html = renderToStaticMarkup(await AlertaSmn());

      expect(html).toContain(`Alerta ${palabra} por tormentas`);
      expect(html).toContain(clases);
    },
  );

  it.each(["Minor", "Unknown"])(
    "I-393 · %s no muestra cartel",
    async (severity) => {
      alertaDe(severity);

      const html = renderToStaticMarkup(await AlertaSmn());

      expect(html).not.toContain('role="status"');
    },
  );

  it.each([
    [
      "ya empezada",
      "2026-12-21T08:00:00-03:00",
      "2026-12-22T08:59:59-03:00",
      "Hasta mañana a las 08:59",
    ],
    [
      "empieza justo ahora",
      "2026-12-21T13:00:00-03:00",
      "2026-12-22T08:59:59-03:00",
      "Hasta mañana a las 08:59",
    ],
    [
      "futura de mañana",
      "2026-12-22T00:00:00-03:00",
      "2026-12-23T08:59:59-03:00",
      "Desde mañana a las 00:00 hasta el miércoles 23 a las 08:59",
    ],
    [
      "termina hoy 23:59:59",
      "2026-12-21T08:00:00-03:00",
      "2026-12-21T23:59:59-03:00",
      "Hasta hoy a las 23:59",
    ],
  ])("U-110 · horario: %s", async (_caso, onset, expires, esperado) => {
    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset,
        expires,
      }),
    });

    const html = renderToStaticMarkup(await AlertaSmn());

    expect(html).toMatch(new RegExp(`<[^>]*text-base[^>]*>${esperado}</`));
  });
  it("U-111 · (regresión) el horario usa la zona de Córdoba", async () => {
    vi.setSystemTime(new Date("2026-12-22T01:00:00Z"));
    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T20:00:00-03:00",
        expires: "2026-12-22T02:30:00Z",
      }),
    });

    const html = renderToStaticMarkup(await AlertaSmn());

    expect(html).toMatch(/<[^>]*text-base[^>]*>Hasta hoy a las 23:30</);

    almacen.clear();
    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T20:00:00-03:00",
        expires: "2026-12-24T02:30:00Z",
      }),
    });

    const html2 = renderToStaticMarkup(await AlertaSmn());

    expect(html2).toMatch(
      /<[^>]*text-base[^>]*>Hasta el miércoles 23 a las 23:30</,
    );
  });

  it.each([
    [
      "naranja de mañana le gana a amarilla de hoy",
      [
        [
          "Moderate",
          "Amarilla",
          "2026-12-21T08:00:00-03:00",
          "2026-12-22T20:00:00-03:00",
        ],
        [
          "Severe",
          "Naranja",
          "2026-12-22T08:00:00-03:00",
          "2026-12-22T10:00:00-03:00",
        ],
      ],
      "naranja por naranja",
    ],
    [
      "entre dos naranjas, la que empieza antes",
      [
        [
          "Severe",
          "Tarde",
          "2026-12-21T15:00:00-03:00",
          "2026-12-23T20:00:00-03:00",
        ],
        [
          "Severe",
          "Temprano",
          "2026-12-21T14:00:00-03:00",
          "2026-12-22T10:00:00-03:00",
        ],
      ],
      "naranja por temprano",
    ],
    [
      "con mismo nivel e inicio, la que termina más tarde",
      [
        [
          "Severe",
          "Corta",
          "2026-12-21T14:00:00-03:00",
          "2026-12-22T10:00:00-03:00",
        ],
        [
          "Severe",
          "Larga",
          "2026-12-21T14:00:00-03:00",
          "2026-12-22T20:00:00-03:00",
        ],
      ],
      "naranja por larga",
    ],
    [
      "roja le gana a naranja",
      [
        [
          "Severe",
          "Naranja",
          "2026-12-21T14:00:00-03:00",
          "2026-12-22T20:00:00-03:00",
        ],
        [
          "Extreme",
          "Roja",
          "2026-12-22T08:00:00-03:00",
          "2026-12-22T10:00:00-03:00",
        ],
      ],
      "roja por roja",
    ],
  ])("U-112 · orden: %s", async (_caso, alertas, titulo) => {
    const urls = alertas.map(
      (_, i) => `https://ssl.smn.gob.ar/feeds/CAP/xml_generados/a${i}.xml`,
    );
    stubFetch({
      [INDICE]: rss(urls),
      ...Object.fromEntries(
        alertas.map(([severity, event, onset, expires], i) => [
          urls[i]!,
          cap({
            severity: severity!,
            event: event!,
            onset: onset!,
            expires: expires!,
            identifier: `x.${i}`,
          }),
        ]),
      ),
    });

    const html = renderToStaticMarkup(await AlertaSmn());

    expect(html.toLowerCase()).toMatch(new RegExp(`alerta ${titulo}<`));
    expect(html.match(/role="status"/g)).toHaveLength(1);
  });

  it.each([
    [
      "vence 1 ms después de ahora",
      "2026-12-21T08:00:00-03:00",
      "2026-12-21T13:00:00.001-03:00",
      true,
    ],
    [
      "vence justo ahora",
      "2026-12-21T08:00:00-03:00",
      "2026-12-21T13:00:00-03:00",
      false,
    ],
    [
      "empieza mañana 23:59:59",
      "2026-12-22T23:59:59-03:00",
      "2026-12-23T08:59:59-03:00",
      true,
    ],
    [
      "empieza pasado mañana 00:00",
      "2026-12-23T00:00:00-03:00",
      "2026-12-23T08:59:59-03:00",
      false,
    ],
  ])("I-394 · vigencia: %s", async (_caso, onset, expires, aparece) => {
    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset,
        expires,
      }),
    });

    const html = renderToStaticMarkup(await AlertaSmn());

    if (aparece) expect(html).toContain('role="status"');
    else expect(html).not.toContain('role="status"');
  });

  it.each([
    ["un polígono de otra zona", [OTRA_ZONA], false],
    ["dos polígonos y el barrio solo en el segundo", [OTRA_ZONA, DENTRO], true],
  ])("I-395 · zona: %s", async (_caso, polygons, aparece) => {
    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T08:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
        polygons,
      }),
    });

    const html = renderToStaticMarkup(await AlertaSmn());

    if (aparece) expect(html).toContain('role="status"');
    else expect(html).not.toContain('role="status"');
  });

  it.each([
    ["status", "Actual", true],
    ["status", "Exercise", false],
    ["status", "System", false],
    ["status", "Test", false],
    ["status", "Draft", false],
    ["msgType", "Alert", true],
    ["msgType", "Update", true],
    ["msgType", "Cancel", false],
    ["msgType", "Ack", false],
    ["msgType", "Error", false],
  ])("I-396 · %s %s", async (campo, valor, aparece) => {
    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T08:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
        [campo]: valor,
      }),
    });

    const html = renderToStaticMarkup(await AlertaSmn());

    if (aparece) expect(html).toContain('role="status"');
    else expect(html).not.toContain('role="status"');
  });

  const ID = "urn:oid:2.49.0.1.32.0.2026.12.21.09.02.02.33";
  const URL_OTRA =
    "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/reemplazo.xml";

  it.each([
    [
      "un Update que ya no alcanza al barrio",
      { msgType: "Update", polygons: [OTRA_ZONA] },
      ID,
      false,
    ],
    ["un Cancel", { msgType: "Cancel" }, ID, false],
    [
      "en segundo lugar de dos referencias",
      { msgType: "Update", polygons: [OTRA_ZONA] },
      `urn:oid:otra ${ID}`,
      false,
    ],
    ["una de status Test", { status: "Test", polygons: [OTRA_ZONA] }, ID, true],
    ["un Ack", { msgType: "Ack", polygons: [OTRA_ZONA] }, ID, true],
    ["un Error", { msgType: "Error", polygons: [OTRA_ZONA] }, ID, true],
    [
      "la forma real, sin el número final",
      { msgType: "Update", polygons: [OTRA_ZONA] },
      "urn:oid:2.49.0.1.32.0.2026.12.21.09.02.02",
      true,
    ],
  ])(
    "I-397 · reemplazo: citada por %s",
    async (_caso, otra, references, aparece) => {
      stubFetch({
        [INDICE]: rss([URL_ALERTA, URL_OTRA]),
        [URL_ALERTA]: cap({
          severity: "Severe",
          event: "Tormentas",
          onset: "2026-12-21T08:00:00-03:00",
          expires: "2026-12-22T08:59:59-03:00",
          identifier: ID,
        }),
        [URL_OTRA]: cap({
          severity: "Severe",
          event: "Tormentas",
          onset: "2026-12-21T08:00:00-03:00",
          expires: "2026-12-22T08:59:59-03:00",
          identifier: "urn:oid:otra.1",
          references,
          ...otra,
        }),
      });

      const html = renderToStaticMarkup(await AlertaSmn());

      if (aparece) expect(html).toContain('role="status"');
      else expect(html).not.toContain('role="status"');
    },
  );
  it("I-417 · reemplazo: citada por un Alert posterior que ya no alcanza al barrio → sin cartel", async () => {
    stubFetch({
      [INDICE]: rss([URL_ALERTA, URL_OTRA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T08:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
        identifier: ID,
      }),
      [URL_OTRA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T08:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
        identifier: "urn:oid:otra.1",
        msgType: "Alert",
        references: ID,
        polygons: [OTRA_ZONA],
      }),
    });

    const html = renderToStaticMarkup(await AlertaSmn());

    expect(html).not.toContain('role="status"');
  });
  it.each([
    ["la que alcanza va primera", true],
    ["la que alcanza va segunda", false],
  ])(
    "I-415 · mismo identifier y contenido distinto: %s → aparece",
    async (_caso, primera) => {
      const base = {
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T08:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
        identifier: ID,
      };
      const alcanza = cap(base);
      const lejos = cap({ ...base, polygons: [OTRA_ZONA] });
      stubFetch({
        [INDICE]: rss([URL_ALERTA, URL_OTRA]),
        [URL_ALERTA]: primera ? alcanza : lejos,
        [URL_OTRA]: primera ? lejos : alcanza,
      });

      const html = renderToStaticMarkup(await AlertaSmn());

      expect(html).toContain('role="status"');
    },
  );
  it("I-398 · la misma alerta en dos archivos (Llanura y Patagonia) muestra un solo cartel", async () => {
    const llanura =
      "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/llanura.xml";
    const patagonia =
      "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/patagonia.xml";
    const alerta = cap({
      severity: "Severe",
      event: "Tormentas",
      onset: "2026-12-21T12:00:00-03:00",
      expires: "2026-12-21T23:00:00-03:00",
    });
    stubFetch({
      [INDICE]: rss([llanura, patagonia]),
      [llanura]: alerta,
      [patagonia]: alerta,
    });

    const html = renderToStaticMarkup(await AlertaSmn());

    expect(html.match(/role="status"/g)).toHaveLength(1);
  });

  it("I-399 · aviso a corto plazo real: con prefijo cap:, sin onset y con sent muestra el cartel", async () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<cap:alert xmlns:cap="urn:oasis:names:tc:emergency:cap:1.2">
<cap:identifier>urn:oid:2.49.0.1.32.0.2026.12.21.12.30.00.1</cap:identifier>
<cap:status>Actual</cap:status><cap:msgType>Alert</cap:msgType>
<cap:sent>2026-12-21T12:30:00-03:00</cap:sent>
<cap:info><cap:event>TORMENTAS FUERTES</cap:event><cap:severity>Severe</cap:severity>
<cap:expires>2026-12-21T17:00:00-03:00</cap:expires>
<cap:area><cap:polygon>${DENTRO}</cap:polygon></cap:area>
</cap:info></cap:alert>`;
    stubFetch({ [INDICE]: rss([URL_ALERTA]), [URL_ALERTA]: xml });

    const html = renderToStaticMarkup(await AlertaSmn());

    expect(html).toMatch(/>Alerta naranja por tormentas fuertes</);
    expect(html).toMatch(/>Hasta hoy a las 17:00</);
  });

  it.each([
    ["Fr&#xED;o extremo", "por frío extremo"],
    ["Fr&#237;o", "por frío<"],
    ["Lluvia &amp; viento", "por lluvia &amp; viento<"],
    ["&lt;b&gt;", "por &lt;b&gt;<"],
  ])(
    "I-400 · entidades en el evento %s se ve como %s",
    async (evento, esperado) => {
      stubFetch({
        [INDICE]: rss([URL_ALERTA]),
        [URL_ALERTA]: cap({
          severity: "Severe",
          event: evento,
          onset: "2026-12-21T12:00:00-03:00",
          expires: "2026-12-21T23:00:00-03:00",
        }),
      });

      const html = renderToStaticMarkup(await AlertaSmn());

      expect(html).toContain(esperado);
      expect(html).not.toContain("<b>");
    },
  );
  const BASE = "https://ssl.smn.gob.ar/feeds/CAP";
  const ALERTA_URL = cap({
    severity: "Severe",
    event: "Tormentas",
    onset: "2026-12-21T12:00:00-03:00",
    expires: "2026-12-21T23:00:00-03:00",
  });
  it.each([
    `${BASE}/avisocortoplazo/a.xml`,
    `${BASE}/xml_generados/a.xml`,
    `${BASE}/ABC/a.xml`,
    `${BASE}/abc/a.xml`,
    `${BASE}/123/a.xml`,
    `${BASE}/a_b/a.xml`,
    `${BASE}/a-b/a.xml`,
    `${BASE}/xml_generados/ABC.xml`,
    `${BASE}/xml_generados/abc.xml`,
    `${BASE}/xml_generados/123.xml`,
    `${BASE}/xml_generados/a_b.xml`,
    `${BASE}/xml_generados/a-b.xml`,
  ])("U-113 · (seguridad) URL pedida: %s", async (url) => {
    stubFetch({ [INDICE]: rss([url]), [url]: ALERTA_URL });

    const html = renderToStaticMarkup(await AlertaSmn());

    expect(html).toContain('role="status"');
  });

  it.each([
    "http://ssl.smn.gob.ar/feeds/CAP/a/b.xml",
    "https://evil.com/feeds/CAP/a/b.xml",
    `https://sslXsmn.gob.ar/feeds/CAP/a/b.xml`,
    `https://ssl.smnXgob.ar/feeds/CAP/a/b.xml`,
    `https://ssl.smn.gobXar/feeds/CAP/a/b.xml`,
    `${BASE}/a/bXxml`,
    `https://ssl.smn.gob.ar.evil.com/feeds/CAP/a/b.xml`,
    `https://ssl.smn.gob.ar@evil.com/feeds/CAP/a/b.xml`,
    `https://ssl.smn.gob.ar:8080/feeds/CAP/a/b.xml`,
    `https://ssl.smn.gob.ar/feeds/OTRA/a/b.xml`,
    `${BASE}/b.xml`,
    `${BASE}/a/c/b.xml`,
    `${BASE}//b.xml`,
    `${BASE}/a/.xml`,
    `${BASE}/../b.xml`,
    `${BASE}/%2e/b.xml`,
    `${BASE}/á/b.xml`,
    `${BASE}/a/á.xml`,
    `${BASE}/a/b.c.xml`,
    `${BASE}/a/b.xml?x=1`,
    `${BASE}/a/b.xml#a`,
    `${BASE}/a/b.xmlx`,
    `${BASE}/a/b.XML`,
    `x https://ssl.smn.gob.ar/feeds/CAP/a/b.xml`,
    `${BASE}/a/b.xml\n`,
  ])("U-113 · (seguridad) URL no pedida: %j", async (url) => {
    stubFetch({ [INDICE]: rss([url]), [url]: ALERTA_URL });

    const html = renderToStaticMarkup(await AlertaSmn());

    expect(html).not.toContain('role="status"');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  const poligonoEn = (texto: string) =>
    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T15:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
        polygons: [texto],
      }),
    });

  it.each([
    ["espacios y salto de línea al principio y al final", `\n  ${DENTRO}  \n`],
  ])(
    "U-114 · (CA-4) texto del polígono bien leído: %s → aparece",
    async (_, texto) => {
      poligonoEn(texto);

      const html = renderToStaticMarkup(await AlertaSmn());

      expect(html).toContain('role="status"');
    },
  );

  it.each([
    [
      "un par de 1 valor",
      "-31.40,-64.40 -31.40,-64.15 -31.60,-64.15 -31.60,-64.40 -31.40",
    ],
    [
      "un par de 3 valores",
      "-31.40,-64.40,0 -31.40,-64.15,0 -31.60,-64.15,0 -31.60,-64.40,0 -31.40,-64.40,0",
    ],
  ])(
    "U-114 · (CA-4) texto del polígono mal formado: %s → se descarta",
    async (_, texto) => {
      poligonoEn(texto);

      const html = renderToStaticMarkup(await AlertaSmn());

      expect(html).not.toContain('role="status"');
    },
  );

  it("I-401 · (seguridad) el índice trae una URL válida y una de otro host: fetch no recibe la segunda y todo pedido lleva redirect error", async () => {
    const OTRO = "https://evil.com/feeds/CAP/xml_generados/tormenta.xml";
    stubFetch({
      [INDICE]: `<?xml version="1.0"?><rss version="2.0"><channel><link>${INDICE}</link><item><link>${URL_ALERTA}</link></item><item><link>${OTRO}</link></item></channel></rss>`,
      [URL_ALERTA]: ALERTA_URL,
      [OTRO]: ALERTA_URL,
    });

    renderToStaticMarkup(await AlertaSmn());

    expect(vi.mocked(fetch).mock.calls).toEqual([
      [INDICE, expect.objectContaining({ redirect: "error" })],
      [URL_ALERTA, expect.objectContaining({ redirect: "error" })],
    ]);
  });
  it("I-402 · (CA-4) con 20 alertas en el índice, nunca hay más de 8 pedidos abiertos, sí llega a haber 8 y se piden las 20", async () => {
    const urls = Array.from(
      { length: 20 },
      (_, i) => `https://ssl.smn.gob.ar/feeds/CAP/xml_generados/a${i}.xml`,
    );
    let abiertos = 0;
    let maximo = 0;
    const pedidas: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === INDICE) return new Response(rss(urls), { status: 200 });
        pedidas.push(url);
        abiertos++;
        maximo = Math.max(maximo, abiertos);
        await new Promise((r) => setTimeout(r, 10));
        abiertos--;
        return new Response(ALERTA_URL, { status: 200 });
      }),
    );

    let listo = false;
    const render = AlertaSmn().then(() => {
      listo = true;
    });
    while (!listo) await vi.advanceTimersByTimeAsync(10);
    await render;

    expect(maximo).toBe(8);
    expect(pedidas.sort()).toEqual([...urls].sort());
  });

  it.each([
    ["sin polígono", { polygons: [] }, undefined],
    [
      "polígono con un par no numérico",
      { polygons: [`${DENTRO} abc,def`] },
      undefined,
    ],
    [
      "sin event",
      { event: "" },
      (x: string) => x.replace(/<event><\/event>/, ""),
    ],
    [
      "sin expires",
      {},
      (x: string) => x.replace(/<expires>[^<]*<\/expires>/, ""),
    ],
    ["expires que no es fecha", { expires: "mañana" }, undefined],
    [
      "sin onset ni sent",
      {},
      (x: string) => x.replace(/<onset>[^<]*<\/onset>/, ""),
    ],
    ["entidad fuera de rango", { event: "Fr&#x110000;o" }, undefined],
  ] as [
    string,
    Partial<Parameters<typeof cap>[0]>,
    ((x: string) => string) | undefined,
  ][])(
    "I-403 · (CA-4) alerta mal formada (%s) junto a una válida: se ve solo la válida, sin error",
    async (_nombre, cambios, ajustar) => {
      const MALA = "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/mala.xml";
      const xmlMala = cap({
        severity: "Extreme",
        event: "Granizo",
        onset: "2026-12-21T15:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
        identifier: "mala.1",
        ...cambios,
      });
      stubFetch({
        [INDICE]: rss([MALA, URL_ALERTA]),
        [MALA]: ajustar ? ajustar(xmlMala) : xmlMala,
        [URL_ALERTA]: cap({
          severity: "Moderate",
          event: "Tormentas",
          onset: "2026-12-21T15:00:00-03:00",
          expires: "2026-12-22T08:59:59-03:00",
        }),
      });

      const html = renderToStaticMarkup(await AlertaSmn());

      expect(html).toContain("Alerta amarilla por tormentas");
      expect(html).not.toContain("roja");
    },
  );

  it("I-404 · (CA-5) caché: dos visitas en el mismo tramo de 10 min piden el índice una vez y muestran el cartel; en el tramo siguiente se pide otra vez y se ve la alerta nueva", async () => {
    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T15:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
      }),
    });
    const pedidosDelIndice = () =>
      vi.mocked(fetch).mock.calls.filter(([url]) => url === INDICE).length;
    const horario =
      /<[^>]*text-base[^>]*>Desde hoy a las 15:00 hasta mañana a las 08:59</;

    const primera = renderToStaticMarkup(await AlertaSmn());
    vi.setSystemTime(new Date("2026-12-21T16:09:59.999Z"));
    const segunda = renderToStaticMarkup(await AlertaSmn());

    expect(pedidosDelIndice()).toBe(1);
    for (const html of [primera, segunda]) {
      expect(html).toContain("Alerta naranja por tormentas");
      expect(html).toMatch(horario);
    }

    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Extreme",
        event: "Granizo",
        onset: "2026-12-21T15:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
      }),
    });
    vi.setSystemTime(new Date("2026-12-21T16:10:00Z"));
    const tercera = renderToStaticMarkup(await AlertaSmn());

    expect(pedidosDelIndice()).toBe(1);
    expect(tercera).toContain("Alerta roja por granizo");
  });
  it("I-416 · (CA-5) dos visitas simultáneas sin caché piden el índice una vez y muestran el cartel; si esa bajada falla, ninguna lo muestra y la visita siguiente vuelve a pedir", async () => {
    const mapa = {
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T15:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
      }),
    };
    const pedidosDelIndice = () =>
      vi.mocked(fetch).mock.calls.filter(([url]) => url === INDICE).length;

    stubFetch(mapa);
    const [a, b] = await Promise.all([AlertaSmn(), AlertaSmn()]);

    expect(pedidosDelIndice()).toBe(1);
    for (const r of [a, b]) {
      expect(renderToStaticMarkup(r)).toContain("Alerta naranja por tormentas");
    }

    almacen.clear();
    vi.setSystemTime(new Date("2026-12-21T16:10:00Z"));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("sin red");
      }),
    );
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const fallidas = await Promise.all([AlertaSmn(), AlertaSmn()]);
    error.mockRestore();

    expect(pedidosDelIndice()).toBe(1);
    expect(fallidas).toEqual([null, null]);

    stubFetch(mapa);
    const siguiente = renderToStaticMarkup(await AlertaSmn());

    expect(pedidosDelIndice()).toBe(1);
    expect(siguiente).toContain("Alerta naranja por tormentas");
  });
  it("I-409 · (CA-6) falla parcial: una alerta responde 500 y otra alcanza al barrio se ve; si ninguna alcanza, sin cartel, console.error y no se guarda", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const ROTA = "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/rota.xml";
    const respuestas = (cuerpoBuena: string) => async (url: string) =>
      url === INDICE
        ? new Response(rss([ROTA, URL_ALERTA]), { status: 200 })
        : url === ROTA
          ? new Response("caído", { status: 500 })
          : new Response(cuerpoBuena, { status: 200 });

    vi.stubGlobal(
      "fetch",
      vi.fn(
        respuestas(
          cap({
            severity: "Severe",
            event: "Tormentas",
            onset: "2026-12-21T15:00:00-03:00",
            expires: "2026-12-22T08:59:59-03:00",
          }),
        ),
      ),
    );
    const conAlcance = renderToStaticMarkup(await AlertaSmn());

    expect(conAlcance).toContain("Alerta naranja por tormentas");
    expect(error).toHaveBeenCalledTimes(0);

    almacen.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        respuestas(
          cap({
            severity: "Severe",
            event: "Tormentas",
            onset: "2026-12-21T15:00:00-03:00",
            expires: "2026-12-22T08:59:59-03:00",
            polygons: [OTRA_ZONA],
          }),
        ),
      ),
    );
    const sinAlcance = await AlertaSmn();

    expect(sinAlcance).toBeNull();
    expect(error).toHaveBeenCalledTimes(1);
    expect(almacen.size).toBe(0);
  });
  it.each([
    [
      "el fetch de una alerta rechaza con TypeError",
      async () => {
        throw new TypeError("fetch failed");
      },
    ],
    [
      "una alerta responde 200 y su .text() rechaza",
      async () => {
        const r = new Response("x", { status: 200 });
        vi.spyOn(r, "text").mockRejectedValue(new TypeError("cuerpo cortado"));
        return r;
      },
    ],
  ])(
    "I-418 · (CA-6) (seguridad) falla suelta que rechaza: %s y otra alcanza al barrio se ve, sin console.error",
    async (_caso, falla) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const ROTA = "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/rota.xml";
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) =>
          url === INDICE
            ? new Response(rss([ROTA, URL_ALERTA]), { status: 200 })
            : url === ROTA
              ? falla()
              : new Response(
                  cap({
                    severity: "Severe",
                    event: "Tormentas",
                    onset: "2026-12-21T15:00:00-03:00",
                    expires: "2026-12-22T08:59:59-03:00",
                  }),
                  { status: 200 },
                ),
        ),
      );

      const html = renderToStaticMarkup(await AlertaSmn());

      expect(html).toContain("Alerta naranja por tormentas");
      expect(error).toHaveBeenCalledTimes(0);
    },
  );
  it("I-418 · (CA-6) (seguridad) una alerta alcanza al barrio y otra no responde: a los 7,999 s sigue esperando; a los 8 s sin cartel, console.error y nada guardado", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const COLGADA =
      "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/colgada.xml";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) =>
        url === INDICE
          ? new Response(rss([COLGADA, URL_ALERTA]), { status: 200 })
          : url === COLGADA
            ? new Promise<Response>((_, rechazar) =>
                init!.signal!.addEventListener("abort", () =>
                  rechazar(init!.signal!.reason),
                ),
              )
            : new Response(
                cap({
                  severity: "Severe",
                  event: "Tormentas",
                  onset: "2026-12-21T15:00:00-03:00",
                  expires: "2026-12-22T08:59:59-03:00",
                }),
                { status: 200 },
              ),
      ),
    );

    let resultado: unknown = "pendiente";
    const visita = AlertaSmn().then((r) => {
      resultado = r;
    });
    await vi.advanceTimersByTimeAsync(7999);
    expect(resultado).toBe("pendiente");
    expect(error).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await visita;
    expect(resultado).toBeNull();
    expect(error).toHaveBeenCalledTimes(1);
    expect(almacen.size).toBe(0);
  });
  it.each(["constructor", "toString", "__proto__"])(
    "I-419 · (CA-4, CA-6) (seguridad) severity heredado de Object.prototype (%s) junto a una Severe válida: dos renders en el mismo tramo → naranja, sin excepción ni undefined",
    async (severity) => {
      const HEREDADA =
        "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/heredada.xml";
      stubFetch({
        [INDICE]: rss([HEREDADA, URL_ALERTA]),
        [HEREDADA]: cap({
          severity,
          event: "Tormentas",
          onset: "2026-12-21T15:00:00-03:00",
          expires: "2026-12-22T08:59:59-03:00",
          identifier: "h.1",
        }),
        [URL_ALERTA]: cap({
          severity: "Severe",
          event: "Tormentas",
          onset: "2026-12-21T15:00:00-03:00",
          expires: "2026-12-22T08:59:59-03:00",
        }),
      });

      for (let i = 0; i < 2; i++) {
        const html = renderToStaticMarkup(await AlertaSmn());
        expect(html).toContain("Alerta naranja por tormentas");
        expect(html).not.toContain("undefined");
      }
    },
  );
  it.each([
    [
      "el fetch de una alerta rechaza con TypeError",
      async () => {
        throw new TypeError("fetch failed");
      },
    ],
    [
      "una alerta responde 200 y su .text() rechaza",
      async () => {
        const r = new Response("x", { status: 200 });
        vi.spyOn(r, "text").mockRejectedValue(new TypeError("cuerpo cortado"));
        return r;
      },
    ],
  ])(
    "I-420 · (CA-5, CA-6) (seguridad) falla suelta que rechaza y la otra alerta está en otra zona (%s): sin cartel, console.error y nada guardado",
    async (_caso, falla) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const ROTA = "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/rota.xml";
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) =>
          url === INDICE
            ? new Response(rss([ROTA, URL_ALERTA]), { status: 200 })
            : url === ROTA
              ? falla()
              : new Response(
                  cap({
                    severity: "Severe",
                    event: "Tormentas",
                    onset: "2026-12-21T15:00:00-03:00",
                    expires: "2026-12-22T08:59:59-03:00",
                    polygons: [OTRA_ZONA],
                  }),
                  { status: 200 },
                ),
        ),
      );

      const resultado = await AlertaSmn();

      expect(resultado).toBeNull();
      expect(error).toHaveBeenCalledTimes(1);
      expect(almacen.size).toBe(0);
    },
  );
  it('I-421 · (CA-1) el ⚠️ del cartel lleva aria-hidden="true"', async () => {
    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T15:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
      }),
    });

    const html = renderToStaticMarkup(await AlertaSmn());

    expect(html).toMatch(/<span[^>]*aria-hidden="true"[^>]*>⚠️<\/span>/);
  });
  it("I-406 · (CA-5, CA-6) el índice responde 500: sin cartel y console.error; la visita siguiente en el mismo tramo vuelve a pedir y muestra la alerta", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const pedidosDelIndice = () =>
      vi.mocked(fetch).mock.calls.filter(([url]) => url === INDICE).length;

    stubFetch({});
    vi.mocked(fetch).mockImplementation(
      async () => new Response("caído", { status: 500 }),
    );
    const primera = await AlertaSmn();

    expect(primera).toBeNull();
    expect(error).toHaveBeenCalledTimes(1);
    expect(pedidosDelIndice()).toBe(1);

    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T15:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
      }),
    });
    const siguiente = renderToStaticMarkup(await AlertaSmn());

    expect(pedidosDelIndice()).toBe(1);
    expect(siguiente).toContain("Alerta naranja por tormentas");
  });
  it.each([
    {
      caso: "fetch rechaza",
      indice: () => Promise.reject(new TypeError("fetch failed")),
      falla: true,
    },
    {
      caso: "200 con HTML sin <rss",
      indice: async () =>
        new Response("<html><body>Mantenimiento</body></html>", {
          status: 200,
        }),
      falla: true,
    },
    {
      caso: "200 con RSS sin alertas",
      indice: async () => new Response(rss([]), { status: 200 }),
      falla: false,
    },
  ])(
    "I-407 · (CA-6) falla del índice ($caso): sin cartel ni excepción; console.error y no se guarda solo si es falla",
    async ({ indice, falla }) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      vi.stubGlobal("fetch", vi.fn(indice));

      const resultado = await AlertaSmn();

      expect(resultado).toBeNull();
      expect(error).toHaveBeenCalledTimes(falla ? 1 : 0);
      expect(almacen.size).toBe(falla ? 0 : 1);
    },
  );
  it.each([
    { caso: "el índice no responde", indiceMs: 0, previo: 0 },
    {
      caso: "el índice tarda 5 s y la alerta no responde",
      indiceMs: 5000,
      previo: 5000,
    },
  ])(
    "I-408 · (CA-6) $caso: a los 7,999 s sigue esperando; a los 8 s sin cartel, console.error y la visita siguiente vuelve a pedir",
    async ({ indiceMs }) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const sinRespuesta = (init?: RequestInit) =>
        new Promise<Response>((_, rechazar) =>
          init!.signal!.addEventListener("abort", () =>
            rechazar(init!.signal!.reason),
          ),
        );
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url !== INDICE) return sinRespuesta(init);
          if (indiceMs === 0) return sinRespuesta(init);
          await new Promise((r) => setTimeout(r, indiceMs));
          return new Response(rss([URL_ALERTA]), { status: 200 });
        }),
      );
      const pedidosDelIndice = () =>
        vi.mocked(fetch).mock.calls.filter(([url]) => url === INDICE).length;

      let resultado: unknown = "pendiente";
      const visita = AlertaSmn().then((r) => {
        resultado = r;
      });
      await vi.advanceTimersByTimeAsync(7999);
      expect(resultado).toBe("pendiente");
      expect(error).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(1);
      await visita;
      expect(resultado).toBeNull();
      expect(error).toHaveBeenCalledTimes(1);
      expect(pedidosDelIndice()).toBe(1);

      stubFetch({
        [INDICE]: rss([URL_ALERTA]),
        [URL_ALERTA]: cap({
          severity: "Severe",
          event: "Tormentas",
          onset: "2026-12-21T15:00:00-03:00",
          expires: "2026-12-22T08:59:59-03:00",
        }),
      });
      const siguiente = renderToStaticMarkup(await AlertaSmn());

      expect(siguiente).toContain("Alerta naranja por tormentas");
    },
  );
  it.each([
    [
      "empieza pasado mañana 00:00",
      "2026-12-23T00:00:00-03:00",
      "2026-12-23T08:59:59-03:00",
    ],
    [
      "vence justo ahora",
      "2026-12-21T08:00:00-03:00",
      "2026-12-21T13:00:00-03:00",
    ],
  ])(
    "I-422 · (CA-1) (seguridad) una falla y una Severe que alcanza al barrio pero no está vigente (%s): dos visitas sin cartel, con console.error y sin guardar",
    async (_caso, onset, expires) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const ROTA = "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/rota.xml";
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) =>
          url === INDICE
            ? new Response(rss([ROTA, URL_ALERTA]), { status: 200 })
            : url === ROTA
              ? new Response("caído", { status: 500 })
              : new Response(
                  cap({
                    severity: "Severe",
                    event: "Tormentas",
                    onset,
                    expires,
                  }),
                  { status: 200 },
                ),
        ),
      );

      const primera = await AlertaSmn();
      expect(primera).toBeNull();
      expect(error).toHaveBeenCalledTimes(1);

      const segunda = await AlertaSmn();
      expect(segunda).toBeNull();
      expect(error).toHaveBeenCalledTimes(2);

      expect(almacen.size).toBe(0);
      expect(
        vi.mocked(fetch).mock.calls.filter(([url]) => url === INDICE),
      ).toHaveLength(2);
    },
  );
  it("I-425 · I-431 · (CA-2) (seguridad) con una falla, al vencer la vigente guardada se vuelve a pedir y lo nuevo se guarda", async () => {
    const ROTA = "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/rota.xml";
    const vigenteHasta1305 = cap({
      severity: "Severe",
      event: "Tormentas",
      onset: "2026-12-21T12:00:00-03:00",
      expires: "2026-12-21T13:05:00-03:00",
    });
    let rota = new Response("caído", { status: 500 });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url === INDICE
          ? new Response(rss([ROTA, URL_ALERTA]), { status: 200 })
          : url === ROTA
            ? rota.clone()
            : new Response(vigenteHasta1305, { status: 200 }),
      ),
    );
    const pedidos = () => vi.mocked(fetch).mock.calls.length;

    const alas1300 = renderToStaticMarkup(await AlertaSmn());
    expect(alas1300).toContain("Alerta naranja por tormentas");
    const primeraBajada = pedidos();
    expect(primeraBajada).toBe(3);

    vi.setSystemTime(new Date("2026-12-21T16:04:59.999Z"));
    const antesDeVencer = renderToStaticMarkup(await AlertaSmn());
    expect(antesDeVencer).toContain("Alerta naranja por tormentas");
    expect(pedidos()).toBe(primeraBajada);

    rota = new Response(
      cap({
        severity: "Extreme",
        event: "Tormentas",
        onset: "2026-12-21T13:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
      }),
      { status: 200 },
    );
    vi.setSystemTime(new Date("2026-12-21T16:05:00Z"));
    const alVencer = renderToStaticMarkup(await AlertaSmn());
    expect(alVencer).toContain("Alerta roja por tormentas");
    const segundaBajada = pedidos();

    vi.setSystemTime(new Date("2026-12-21T16:06:00Z"));
    const despues = renderToStaticMarkup(await AlertaSmn());
    expect(despues).toContain("Alerta roja por tormentas");
    expect(pedidos()).toBe(segundaBajada);
  });

  describe("sobre una vigente hasta las 13:05 guardada con una falla", () => {
    const ROTA = "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/rota.xml";
    const roja = cap({
      severity: "Extreme",
      event: "Tormentas",
      onset: "2026-12-21T13:00:00-03:00",
      expires: "2026-12-22T08:59:59-03:00",
    });
    // null: el archivo está caído
    let rota: string | null;
    const pedidosDelIndice = () =>
      vi.mocked(fetch).mock.calls.filter(([url]) => url === INDICE).length;

    beforeEach(async () => {
      rota = null;
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => {
          if (url === INDICE)
            return new Response(rss([ROTA, URL_ALERTA]), { status: 200 });
          if (url === ROTA)
            return rota === null
              ? new Response("caído", { status: 500 })
              : new Response(rota, { status: 200 });
          return new Response(
            cap({
              severity: "Severe",
              event: "Tormentas",
              onset: "2026-12-21T12:00:00-03:00",
              expires: "2026-12-21T13:05:00-03:00",
            }),
            { status: 200 },
          );
        }),
      );
      expect(renderToStaticMarkup(await AlertaSmn())).toContain(
        "Alerta naranja por tormentas",
      );
      vi.setSystemTime(new Date("2026-12-21T16:05:00Z"));
    });

    it("I-426 · (CA-2) (regresión) (seguridad) si la segunda bajada falla: sin cartel, console.error y la visita siguiente vuelve a pedir", async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});

      expect(await AlertaSmn()).toBeNull();
      expect(error).toHaveBeenCalledTimes(1);

      rota = roja;
      vi.setSystemTime(new Date("2026-12-21T16:06:00Z"));
      const siguiente = renderToStaticMarkup(await AlertaSmn());

      expect(siguiente).toContain("Alerta roja por tormentas");
    });

    it("I-427 · (CA-2) (regresión) dos visitas simultáneas comparten la segunda bajada", async () => {
      rota = roja;
      const antes = pedidosDelIndice();

      const visitas = await Promise.all([AlertaSmn(), AlertaSmn()]);

      expect(pedidosDelIndice()).toBe(antes + 1);
      for (const visita of visitas)
        expect(renderToStaticMarkup(visita)).toContain(
          "Alerta roja por tormentas",
        );
    });
  });

  describe("I-430 · (CA-2) (seguridad) la segunda bajada", () => {
    const ROTA = "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/rota.xml";
    const alerta = (severity: string, expires: string, polygons?: string[]) =>
      cap({
        severity,
        event: "Tormentas",
        onset: "2026-12-21T12:00:00-03:00",
        expires,
        polygons,
      });
    const MANIANA = "2026-12-22T08:59:59-03:00";
    // null: el archivo está caído
    let archivos: { rota: string | null; otra: string };
    const pedidos = () => vi.mocked(fetch).mock.calls.length;
    const visita = async (hora: string) => {
      vi.setSystemTime(new Date(`2026-12-21T${hora}-03:00`));
      return renderToStaticMarkup(await AlertaSmn());
    };

    beforeEach(() => {
      archivos = {
        rota: null,
        otra: alerta("Severe", "2026-12-21T13:05:00-03:00"),
      };
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => {
          if (url === INDICE)
            return new Response(rss([ROTA, URL_ALERTA]), { status: 200 });
          const cuerpo = url === ROTA ? archivos.rota : archivos.otra;
          return cuerpo === null
            ? new Response("caído", { status: 500 })
            : new Response(cuerpo, { status: 200 });
        }),
      );
    });

    it("con otra falla, al vencer lo que trajo se vuelve a consultar en el mismo tramo", async () => {
      expect(await visita("13:00:00")).toContain("Alerta naranja");

      archivos.otra = alerta("Extreme", "2026-12-21T13:07:00-03:00");
      expect(await visita("13:05:00")).toContain("Alerta roja");

      archivos.rota = alerta("Moderate", MANIANA);
      expect(await visita("13:07:00")).toContain("Alerta amarilla");
    });

    it("sin fallas y sin vigentes se guarda; el tramo siguiente tiene su propia segunda bajada", async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      expect(await visita("13:00:00")).toContain("Alerta naranja");

      archivos.rota = alerta("Extreme", MANIANA, [OTRA_ZONA]);
      expect(await visita("13:05:00")).toBe("");
      const guardado = pedidos();
      expect(await visita("13:06:00")).toBe("");
      expect(pedidos()).toBe(guardado);
      expect(error).not.toHaveBeenCalled();

      archivos = {
        rota: null,
        otra: alerta("Severe", "2026-12-21T13:15:00-03:00"),
      };
      expect(await visita("13:10:00")).toContain("Alerta naranja");

      archivos.rota = alerta("Extreme", MANIANA);
      expect(await visita("13:15:00")).toContain("Alerta roja");
    });
  });

  it.each([
    ["es la única del índice, sin references", []],
    [
      "otra, de otra zona, trae un references que empieza con un espacio",
      [
        cap({
          severity: "Severe",
          event: "Tormentas",
          onset: "2026-12-21T12:00:00-03:00",
          expires: "2026-12-22T08:59:59-03:00",
          polygons: [OTRA_ZONA],
          identifier: "urn:oid:otra.1",
          references: " urn:oid:ajeno.1",
        }),
      ],
    ],
  ])(
    "I-428 · (CA-3) (seguridad) una Severe vigente sin identifier se ve: %s",
    async (_caso, otras) => {
      const urls = otras.map((_, i) => URL_ALERTA.replace(".xml", `${i}.xml`));
      stubFetch({
        [INDICE]: rss([URL_ALERTA, ...urls]),
        [URL_ALERTA]: cap({
          severity: "Severe",
          event: "Tormentas",
          onset: "2026-12-21T12:00:00-03:00",
          expires: "2026-12-22T08:59:59-03:00",
          identifier: "",
        }),
        ...Object.fromEntries(urls.map((url, i) => [url, otras[i]!])),
      });

      const html = renderToStaticMarkup(await AlertaSmn());

      expect(html).toContain("Alerta naranja por tormentas");
    },
  );

  it("I-423 · (CA-1) (regresión) con una falla, una vigente y otra que empieza pasado mañana: se ve la vigente, sin console.error y se guarda", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const ROTA = "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/rota.xml";
    const FUTURA = "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/futura.xml";
    stubFetch({
      [INDICE]: rss([ROTA, URL_ALERTA, FUTURA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T12:00:00-03:00",
        expires: "2026-12-22T08:59:59-03:00",
      }),
      [FUTURA]: cap({
        severity: "Extreme",
        event: "Tormentas",
        onset: "2026-12-23T00:00:00-03:00",
        expires: "2026-12-23T08:59:59-03:00",
      }),
    });

    const primera = renderToStaticMarkup(await AlertaSmn());
    const pedidos = vi.mocked(fetch).mock.calls.length;
    const segunda = renderToStaticMarkup(await AlertaSmn());

    expect(primera).toContain("Alerta naranja por tormentas");
    expect(segunda).toContain("Alerta naranja por tormentas");
    expect(vi.mocked(fetch).mock.calls.length).toBe(pedidos);
    expect(error).not.toHaveBeenCalled();
  });

  it("I-424 · (CA-1) (regresión) sin fallas y la única que alcanza empieza pasado mañana: sin cartel, sin console.error y se guarda", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-23T00:00:00-03:00",
        expires: "2026-12-23T08:59:59-03:00",
      }),
    });

    const primera = await AlertaSmn();
    const pedidos = vi.mocked(fetch).mock.calls.length;
    const segunda = await AlertaSmn();

    expect(primera).toBeNull();
    expect(segunda).toBeNull();
    expect(vi.mocked(fetch).mock.calls.length).toBe(pedidos);
    expect(error).not.toHaveBeenCalled();
  });

  it.each([
    ["un espacio al principio", " urn:oid:severa.1"],
    ["un salto de línea al principio", "\nurn:oid:severa.1"],
    ["una tabulación al principio", "\turn:oid:severa.1"],
    ["un espacio entre dos ids", "urn:oid:ajeno.1 urn:oid:severa.1"],
    ["un salto de línea entre dos ids", "urn:oid:ajeno.1\nurn:oid:severa.1"],
    ["una tabulación entre dos ids", "urn:oid:ajeno.1\turn:oid:severa.1"],
  ])(
    "I-429 · I-432 · (CA-3) (regresión) un Cancel que cita en references a una Severe vigente la reemplaza: %s",
    async (_caso, references) => {
      const CANCEL =
        "https://ssl.smn.gob.ar/feeds/CAP/xml_generados/cancel.xml";
      stubFetch({
        [INDICE]: rss([URL_ALERTA, CANCEL]),
        [URL_ALERTA]: cap({
          severity: "Severe",
          event: "Tormentas",
          onset: "2026-12-21T12:00:00-03:00",
          expires: "2026-12-22T08:59:59-03:00",
          identifier: "urn:oid:severa.1",
        }),
        [CANCEL]: cap({
          severity: "Severe",
          event: "Tormentas",
          onset: "2026-12-21T12:00:00-03:00",
          expires: "2026-12-22T08:59:59-03:00",
          msgType: "Cancel",
          identifier: "urn:oid:cancel.1",
          references,
        }),
      });

      const resultado = await AlertaSmn();

      expect(resultado).toBeNull();
    },
  );

  it("I-405 · (CA-2, CA-5) con la alerta en caché, una visita posterior al expires en el mismo tramo no muestra cartel ni pide nada", async () => {
    stubFetch({
      [INDICE]: rss([URL_ALERTA]),
      [URL_ALERTA]: cap({
        severity: "Severe",
        event: "Tormentas",
        onset: "2026-12-21T12:00:00-03:00",
        expires: "2026-12-21T13:05:00-03:00",
      }),
    });

    const antes = renderToStaticMarkup(await AlertaSmn());
    const pedidos = vi.mocked(fetch).mock.calls.length;
    vi.setSystemTime(new Date("2026-12-21T16:06:00Z"));
    const despues = renderToStaticMarkup(await AlertaSmn());

    expect(antes).toContain("Alerta naranja por tormentas");
    expect(despues).not.toContain("Alerta");
    expect(vi.mocked(fetch).mock.calls.length).toBe(pedidos);
  });
});
