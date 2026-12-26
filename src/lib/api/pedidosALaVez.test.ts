import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/guard", () => ({
  requireSession: vi.fn(),
  getUserId: vi.fn(),
}));
vi.mock("@/lib/prisma/client", () => ({ prisma: { $transaction: vi.fn() } }));

import { NextRequest, NextResponse } from "next/server";
import { encode } from "next-auth/jwt";
import { getUserId, requireSession } from "@/lib/api/guard";
import { prisma } from "@/lib/prisma/client";

const SECRET = "secreto-de-prueba-HU-52";

let registrarDispositivo: (req: NextRequest) => Promise<Response>;
let reportarClima: (req: NextRequest) => Promise<Response>;

// Lo justo para que las dos rutas lleguen al 201
const tx = {
  $executeRaw: async () => {},
  pushSubscription: {
    upsert: async () => {},
    findMany: async () => [],
    deleteMany: async () => {},
  },
  reporteClima: {
    count: async () => 0,
    findFirst: async () => null,
    create: async () => ({ id: 1, createdAt: new Date() }),
  },
};

beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubEnv("AUTH_SECRET", SECRET);
  vi.stubEnv("AUTH_URL", undefined);
  vi.stubEnv("NEXTAUTH_URL", undefined);
  // `mockReset` descarta las retenciones que un test haya dejado sin usar
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ session: {} } as never);
  vi.mocked(prisma.$transaction)
    .mockReset()
    .mockImplementation((async (cb: (t: typeof tx) => Promise<unknown>) =>
      cb(tx)) as never);
  // El contador de pedidos en curso vive en el módulo: cada test carga uno nuevo
  vi.resetModules();
  registrarDispositivo = (await import("@/app/api/push/subscribe/route")).POST;
  reportarClima = (await import("@/app/api/clima/reportes/route")).POST;
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const COOKIE_HTTP = "authjs.session-token";
const COOKIE_HTTPS = "__Secure-authjs.session-token";

async function cookieDe(usuarioId: number, nombre = COOKIE_HTTP) {
  const token = await encode({
    token: { id: String(usuarioId) },
    secret: SECRET,
    salt: nombre,
  });
  return `${nombre}=${token}`;
}

type Llegada = { origen: string; headers?: Record<string, string> };
const POR_HTTP: Llegada = { origen: "http://localhost" };

function registrarCon(cookie: string, nombre: string, llegada = POR_HTTP) {
  return registrarDispositivo(
    new NextRequest(`${llegada.origen}/api/push/subscribe`, {
      method: "POST",
      headers: { cookie, ...llegada.headers },
      body: JSON.stringify({
        endpoint: `https://fcm.googleapis.com/${nombre}`,
        keys: { p256dh: "a", auth: "b" },
      }),
    }),
  );
}

function reportarCon(cookie: string, llegada = POR_HTTP) {
  return reportarClima(
    new NextRequest(`${llegada.origen}/api/clima/reportes`, {
      method: "POST",
      headers: { cookie, ...llegada.headers },
      body: JSON.stringify({
        tipo: "GRANIZO",
        latitud: -31.496,
        longitud: -64.2777,
      }),
    }),
  );
}

// Las próximas transacciones no empiezan hasta que el test las suelta, y
// ahí se confirman o fallan
function retener(cuantas: number, { fallan }: { fallan: boolean }) {
  const transaccionSimulada = vi
    .mocked(prisma.$transaction)
    .getMockImplementation()!;
  let soltar!: () => void;
  const suelta = new Promise<void>((r) => (soltar = r));
  for (let i = 0; i < cuantas; i++) {
    vi.mocked(prisma.$transaction).mockImplementationOnce((async (
      cb: never,
    ) => {
      await suelta;
      if (fallan) throw new Error("falló la transacción");
      return transaccionSimulada(cb);
    }) as never);
  }
  return soltar;
}

const retenerCinco = (opciones: { fallan: boolean }) => retener(5, opciones);

describe("pedidos a la vez · POST /api/push/subscribe y /api/clima/reportes", () => {
  it("I-514, I-527 · la cuenta 42, con 5 registros en curso, recibe 429 en el sexto sin mirar la sesión ni abrir otra transacción", async () => {
    vi.mocked(getUserId).mockReturnValue(42);
    const soltar = retenerCinco({ fallan: false });
    const cookie = await cookieDe(42);
    const enCurso = [1, 2, 3, 4, 5].map((n) => registrarCon(cookie, `${n}`));
    await vi.waitFor(() =>
      expect(prisma.$transaction).toHaveBeenCalledTimes(5),
    );

    const sexto = await registrarCon(cookie, "6");

    expect(sexto.status).toBe(429);
    expect(await sexto.json()).toEqual({
      error:
        "Demasiados intentos a la vez. Esperá un momento y volvé a probar.",
    });
    expect(requireSession).toHaveBeenCalledTimes(5);
    expect(prisma.$transaction).toHaveBeenCalledTimes(5);

    soltar();
    const respuestas = await Promise.all(enCurso);
    expect(respuestas.map((r) => r.status)).toEqual([201, 201, 201, 201, 201]);
  });

  it("I-517 · la cuenta 57, con 5 registros en curso que fallan y otros 3 cortados con 429, después tiene otra vez 5 lugares y no más", async () => {
    vi.mocked(getUserId).mockReturnValue(57);
    const cookie = await cookieDe(57);

    const soltarLosQueFallan = retenerCinco({ fallan: true });
    const fallidos = Promise.allSettled(
      [1, 2, 3, 4, 5].map((n) => registrarCon(cookie, `${n}`)),
    );
    await vi.waitFor(() =>
      expect(prisma.$transaction).toHaveBeenCalledTimes(5),
    );
    const cortados = await Promise.all(
      [6, 7, 8].map((n) => registrarCon(cookie, `${n}`)),
    );
    expect(cortados.map((r) => r.status)).toEqual([429, 429, 429]);
    soltarLosQueFallan();
    expect((await fallidos).map((r) => r.status)).toEqual(
      Array(5).fill("rejected"),
    );

    const soltar = retenerCinco({ fallan: false });
    const enCurso = [9, 10, 11, 12, 13].map((n) =>
      registrarCon(cookie, `${n}`),
    );
    await vi.waitFor(() =>
      expect(prisma.$transaction).toHaveBeenCalledTimes(10),
    );

    const sexto = await registrarCon(cookie, "14");

    expect(sexto.status).toBe(429);
    soltar();
    const respuestas = await Promise.all(enCurso);
    expect(respuestas.map((r) => r.status)).toEqual([201, 201, 201, 201, 201]);
  });

  it("I-515, I-527 · la cuenta 57, con 5 reportes en curso, recibe 429 en el sexto sin mirar la sesión ni abrir otra transacción", async () => {
    vi.mocked(getUserId).mockReturnValue(57);
    const soltar = retenerCinco({ fallan: false });
    const cookie = await cookieDe(57);
    const enCurso = [1, 2, 3, 4, 5].map(() => reportarCon(cookie));
    await vi.waitFor(() =>
      expect(prisma.$transaction).toHaveBeenCalledTimes(5),
    );

    const sexto = await reportarCon(cookie);

    expect(sexto.status).toBe(429);
    expect(await sexto.json()).toEqual({
      error:
        "Demasiados intentos a la vez. Esperá un momento y volvé a probar.",
    });
    expect(requireSession).toHaveBeenCalledTimes(5);
    expect(prisma.$transaction).toHaveBeenCalledTimes(5);

    soltar();
    const respuestas = await Promise.all(enCurso);
    expect(respuestas.map((r) => r.status)).toEqual([201, 201, 201, 201, 201]);
  });

  it("I-516 · la cuenta 42, con 3 registros y 2 reportes en curso, recibe 429 en las dos rutas y la 57 recibe 201", async () => {
    vi.mocked(getUserId).mockReturnValue(42);
    const soltar = retenerCinco({ fallan: false });
    const cookie = await cookieDe(42);
    const enCurso = [
      ...[1, 2, 3].map((n) => registrarCon(cookie, `${n}`)),
      ...[1, 2].map(() => reportarCon(cookie)),
    ];
    await vi.waitFor(() =>
      expect(prisma.$transaction).toHaveBeenCalledTimes(5),
    );

    const otroRegistro = await registrarCon(cookie, "4");
    const otroReporte = await reportarCon(cookie);
    const deOtra = await cookieDe(57);
    const registroDeOtra = await registrarCon(deOtra, "5");
    const reporteDeOtra = await reportarCon(deOtra);

    expect([otroRegistro.status, otroReporte.status]).toEqual([429, 429]);
    expect([registroDeOtra.status, reporteDeOtra.status]).toEqual([201, 201]);
    soltar();
    await Promise.all(enCurso);
  });

  it("I-524 · la cuenta 57, con 5 reportes en curso que fallan y otros 3 cortados con 429, después tiene otra vez 5 lugares y no más", async () => {
    vi.mocked(getUserId).mockReturnValue(57);
    const cookie = await cookieDe(57);

    const soltarLosQueFallan = retenerCinco({ fallan: true });
    const fallidos = Promise.allSettled(
      [1, 2, 3, 4, 5].map(() => reportarCon(cookie)),
    );
    await vi.waitFor(() =>
      expect(prisma.$transaction).toHaveBeenCalledTimes(5),
    );
    const cortados = await Promise.all(
      [6, 7, 8].map(() => reportarCon(cookie)),
    );
    expect(cortados.map((r) => r.status)).toEqual([429, 429, 429]);
    soltarLosQueFallan();
    expect((await fallidos).map((r) => r.status)).toEqual(
      Array(5).fill("rejected"),
    );

    const soltar = retenerCinco({ fallan: false });
    const enCurso = [9, 10, 11, 12, 13].map(() => reportarCon(cookie));
    await vi.waitFor(() =>
      expect(prisma.$transaction).toHaveBeenCalledTimes(10),
    );

    const sexto = await reportarCon(cookie);

    expect(sexto.status).toBe(429);
    soltar();
    const respuestas = await Promise.all(enCurso);
    expect(respuestas.map((r) => r.status)).toEqual([201, 201, 201, 201, 201]);
  });
});

const RUTAS = [
  {
    ruta: "/api/push/subscribe",
    pedir: (cookie: string, n: number, llegada: Llegada) =>
      registrarCon(cookie, `${n}`, llegada),
  },
  {
    ruta: "/api/clima/reportes",
    pedir: (cookie: string, _n: number, llegada: Llegada) =>
      reportarCon(cookie, llegada),
  },
];

type Caso = {
  caso: string;
  cookie: string;
  llegada: Llegada;
  variable?: "AUTH_URL" | "NEXTAUTH_URL";
  url?: string;
};

const LLEGADAS: Caso[] = [
  { caso: "por http", cookie: COOKIE_HTTP, llegada: POR_HTTP },
  {
    caso: "por https",
    cookie: COOKIE_HTTPS,
    llegada: { origen: "https://localhost" },
  },
  {
    caso: "por https detrás de un proxy",
    cookie: COOKIE_HTTPS,
    llegada: { ...POR_HTTP, headers: { "x-forwarded-proto": "https" } },
  },
  {
    caso: "con AUTH_URL en https y el pedido por http",
    cookie: COOKIE_HTTPS,
    llegada: POR_HTTP,
    variable: "AUTH_URL",
  },
  {
    caso: "con NEXTAUTH_URL en https y el pedido por http",
    cookie: COOKIE_HTTPS,
    llegada: POR_HTTP,
    variable: "NEXTAUTH_URL",
  },
];

// Otras formas de escribir `https` que `auth()` también acepta
const LLEGADAS_ESCRITAS_DISTINTO: Caso[] = [
  {
    caso: "con x-forwarded-proto en https:",
    cookie: COOKIE_HTTPS,
    llegada: { ...POR_HTTP, headers: { "x-forwarded-proto": "https:" } },
  },
  {
    caso: "con x-forwarded-proto en HTTPS",
    cookie: COOKIE_HTTPS,
    llegada: { ...POR_HTTP, headers: { "x-forwarded-proto": "HTTPS" } },
  },
  {
    caso: "con AUTH_URL en HTTPS:// y el pedido por http",
    cookie: COOKIE_HTTPS,
    llegada: POR_HTTP,
    variable: "AUTH_URL",
    url: "HTTPS://vecindar.example",
  },
  {
    caso: "con un tabulador en medio de x-forwarded-proto",
    cookie: COOKIE_HTTPS,
    llegada: { ...POR_HTTP, headers: { "x-forwarded-proto": "ht\ttps" } },
  },
  {
    caso: "con un espacio delante de AUTH_URL y el pedido por http",
    cookie: COOKIE_HTTPS,
    llegada: POR_HTTP,
    variable: "AUTH_URL",
    url: " https://vecindar.example",
  },
];

describe.each(RUTAS)("la cookie de sesión · POST $ruta", ({ pedir }) => {
  async function elSextoRecibe429({
    cookie: nombre,
    llegada,
    variable,
    url = "https://vecindar.example",
  }: Caso) {
    if (variable) vi.stubEnv(variable, url);
    vi.mocked(getUserId).mockReturnValue(42);
    const soltar = retenerCinco({ fallan: false });
    const cookie = await cookieDe(42, nombre);
    const enCurso = [1, 2, 3, 4, 5].map((n) => pedir(cookie, n, llegada));
    await vi.waitFor(() =>
      expect(prisma.$transaction).toHaveBeenCalledTimes(5),
    );

    const sexto = await pedir(cookie, 6, llegada);

    expect(sexto.status).toBe(429);
    soltar();
    await Promise.all(enCurso);
  }

  it.each(LLEGADAS)("I-521 · $caso, el sexto recibe 429", elSextoRecibe429);

  it.each(LLEGADAS_ESCRITAS_DISTINTO)(
    "I-525 · $caso, el sexto recibe 429",
    elSextoRecibe429,
  );
});

describe.each(RUTAS)("los lugares · POST $ruta", ({ pedir }) => {
  it("I-518 · con 5 en curso termina uno solo: entra uno más y el siguiente recibe 429", async () => {
    vi.mocked(getUserId).mockReturnValue(42);
    const soltarUno = retener(1, { fallan: false });
    const soltarCuatro = retener(4, { fallan: false });
    const cookie = await cookieDe(42);
    const enCurso = [1, 2, 3, 4, 5].map((n) => pedir(cookie, n, POR_HTTP));
    await vi.waitFor(() =>
      expect(prisma.$transaction).toHaveBeenCalledTimes(5),
    );

    soltarUno();
    expect((await Promise.race(enCurso)).status).toBe(201);
    const soltarElNuevo = retener(1, { fallan: false });
    const nuevo = pedir(cookie, 6, POR_HTTP);
    await vi.waitFor(() =>
      expect(prisma.$transaction).toHaveBeenCalledTimes(6),
    );

    const siguiente = await pedir(cookie, 7, POR_HTTP);

    expect(siguiente.status).toBe(429);
    soltarCuatro();
    soltarElNuevo();
    expect((await nuevo).status).toBe(201);
    await Promise.all(enCurso);
  });
});

function pedirConCuerpo(
  post: (req: NextRequest) => Promise<Response>,
  cookie: string,
  cuerpo: unknown,
) {
  return post(
    new NextRequest("http://localhost/api", {
      method: "POST",
      headers: { cookie },
      body: JSON.stringify(cuerpo),
    }),
  );
}

function sesionRechazada(status: number, error: string) {
  for (let i = 0; i < 5; i++) {
    vi.mocked(requireSession).mockResolvedValueOnce({
      response: NextResponse.json({ error }, { status }),
    });
  }
}

type Rechazo = {
  ruta: string;
  rechazo: string;
  status: number;
  error: string;
  pedir: (cookie: string) => Promise<Response>;
  valido: (cookie: string) => Promise<Response>;
  preparar?: () => void;
};

const registrarValido = (cookie: string) => registrarCon(cookie, "valido");
const reportarValido = (cookie: string) => reportarCon(cookie);

// Los rechazos de la sesión, iguales en las dos rutas
function deSesion(ruta: string, valido: Rechazo["valido"]): Rechazo[] {
  return [
    { rechazo: "sin sesión", status: 401, error: "No autorizado" },
    {
      rechazo: "prueba vencida",
      status: 403,
      error: "Tu período de prueba terminó.",
    },
  ].map((caso) => ({
    ...caso,
    ruta,
    valido,
    pedir: valido,
    preparar: () => sesionRechazada(caso.status, caso.error),
  }));
}

const RECHAZOS: Rechazo[] = [
  ...deSesion("/api/push/subscribe", registrarValido),
  ...deSesion("/api/clima/reportes", reportarValido),
  {
    ruta: "/api/push/subscribe",
    valido: registrarValido,
    rechazo: "datos inválidos",
    status: 400,
    error: "Datos de suscripción inválidos.",
    pedir: (cookie) => pedirConCuerpo(registrarDispositivo, cookie, {}),
  },
  {
    ruta: "/api/push/subscribe",
    valido: registrarValido,
    rechazo: "dirección desconocida",
    status: 400,
    error:
      "Este navegador no es compatible con las notificaciones de la app. Probá con otro, como Chrome, o avisale al administrador.",
    pedir: (cookie) =>
      pedirConCuerpo(registrarDispositivo, cookie, {
        endpoint: "https://servicio.example/1",
        keys: { p256dh: "a", auth: "b" },
      }),
  },
  {
    ruta: "/api/clima/reportes",
    valido: reportarValido,
    rechazo: "datos inválidos",
    status: 400,
    error: "Elegí qué pasa.",
    pedir: (cookie) => pedirConCuerpo(reportarClima, cookie, {}),
  },
  {
    ruta: "/api/clima/reportes",
    valido: reportarValido,
    rechazo: "tope diario",
    status: 429,
    error: "Podés reportar el clima hasta 5 veces por día.",
    pedir: reportarValido,
    preparar: () => {
      const count = vi.spyOn(tx.reporteClima, "count");
      for (let i = 0; i < 5; i++) count.mockResolvedValueOnce(5);
    },
  },
];

describe("cada rechazo libera su lugar", () => {
  it.each(RECHAZOS)(
    "I-519 · POST $ruta, después de 5 rechazos por $rechazo entra uno válido",
    async ({ pedir, valido, preparar, status, error }) => {
      vi.mocked(getUserId).mockReturnValue(42);
      const cookie = await cookieDe(42);
      preparar?.();

      for (let i = 0; i < 5; i++) {
        const rechazado = await pedir(cookie);
        expect(rechazado.status).toBe(status);
        expect((await rechazado.json()).error).toBe(error);
      }

      expect((await valido(cookie)).status).toBe(201);
    },
  );
});

const COOKIES_SIN_FIRMA_VALIDA = [
  { caso: "sin cookie", cookieInvalida: async () => "" },
  {
    caso: "con una cookie de la 42 firmada con otro secreto",
    cookieInvalida: async () => {
      const token = await encode({
        token: { id: "42" },
        secret: "otro-secreto",
        salt: COOKIE_HTTP,
      });
      return `${COOKIE_HTTP}=${token}`;
    },
  },
];

describe.each(RUTAS)("sin una firma válida · POST $ruta", ({ pedir }) => {
  it.each(COOKIES_SIN_FIRMA_VALIDA)(
    "I-522 · 6 pedidos a la vez $caso no ocupan lugares de la 42",
    async ({ cookieInvalida }) => {
      vi.mocked(getUserId).mockReturnValue(42);
      let soltar!: () => void;
      const suelta = new Promise<void>((r) => (soltar = r));
      for (let i = 0; i < 6; i++) {
        vi.mocked(requireSession).mockImplementationOnce(async () => {
          await suelta;
          return {
            response: NextResponse.json(
              { error: "No autorizado" },
              { status: 401 },
            ),
          };
        });
      }
      const invalida = await cookieInvalida();
      const enCurso = [1, 2, 3, 4, 5, 6].map((n) =>
        pedir(invalida, n, POR_HTTP),
      );
      await vi.waitFor(() => expect(requireSession).toHaveBeenCalledTimes(6));

      const valido = await pedir(await cookieDe(42), 7, POR_HTTP);

      expect(valido.status).toBe(201);
      soltar();
      const respuestas = await Promise.all(enCurso);
      expect(respuestas.map((r) => r.status)).toEqual(Array(6).fill(401));
    },
  );
});

describe("el secreto de la cookie", () => {
  async function elSextoRegistroRecibe429() {
    vi.mocked(getUserId).mockReturnValue(42);
    const soltar = retenerCinco({ fallan: false });
    const cookie = await cookieDe(42);
    const enCurso = [1, 2, 3, 4, 5].map((n) => registrarCon(cookie, `${n}`));
    await vi.waitFor(() =>
      expect(prisma.$transaction).toHaveBeenCalledTimes(5),
    );

    const sexto = await registrarCon(cookie, "6");

    expect(sexto.status).toBe(429);
    soltar();
    await Promise.all(enCurso);
  }

  it("I-523 · con NEXTAUTH_SECRET y sin AUTH_SECRET, el sexto recibe 429", async () => {
    vi.stubEnv("AUTH_SECRET", undefined);
    vi.stubEnv("NEXTAUTH_SECRET", SECRET);

    await elSextoRegistroRecibe429();
  });

  it("I-526 · con AUTH_SECRET y NEXTAUTH_SECRET distintos y la cookie firmada con AUTH_SECRET, el sexto recibe 429", async () => {
    vi.stubEnv("NEXTAUTH_SECRET", "otro-secreto");

    await elSextoRegistroRecibe429();
  });
});
