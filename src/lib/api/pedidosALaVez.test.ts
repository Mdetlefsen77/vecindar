import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/guard", () => ({
  requireSession: vi.fn(),
  getUserId: vi.fn(),
}));
vi.mock("@/lib/prisma/client", () => ({ prisma: { $transaction: vi.fn() } }));

import { NextRequest } from "next/server";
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
  vi.mocked(requireSession).mockResolvedValue({ session: {} } as never);
  // `mockReset` descarta las retenciones que un test haya dejado sin usar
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

async function cookieDe(usuarioId: number) {
  const nombre = "authjs.session-token";
  const token = await encode({
    token: { id: String(usuarioId) },
    secret: SECRET,
    salt: nombre,
  });
  return `${nombre}=${token}`;
}

function registrarCon(cookie: string, nombre: string) {
  return registrarDispositivo(
    new NextRequest("http://localhost/api/push/subscribe", {
      method: "POST",
      headers: { cookie },
      body: JSON.stringify({
        endpoint: `https://fcm.googleapis.com/${nombre}`,
        keys: { p256dh: "a", auth: "b" },
      }),
    }),
  );
}

function reportarCon(cookie: string) {
  return reportarClima(
    new NextRequest("http://localhost/api/clima/reportes", {
      method: "POST",
      headers: { cookie },
      body: JSON.stringify({
        tipo: "GRANIZO",
        latitud: -31.496,
        longitud: -64.2777,
      }),
    }),
  );
}

// Las próximas 5 transacciones no empiezan hasta que el test las suelta, y
// ahí se confirman o fallan
function retenerCinco({ fallan }: { fallan: boolean }) {
  const transaccionSimulada = vi
    .mocked(prisma.$transaction)
    .getMockImplementation()!;
  let soltar!: () => void;
  const suelta = new Promise<void>((r) => (soltar = r));
  for (let i = 0; i < 5; i++) {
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

describe("pedidos a la vez · POST /api/push/subscribe y /api/clima/reportes", () => {
  it("I-514 · la cuenta 42, con 5 registros en curso, recibe 429 en el sexto sin mirar la sesión ni abrir otra transacción", async () => {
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
      error: "Hay demasiados pedidos a la vez. Probá de nuevo en un momento.",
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

  it("I-515 · la cuenta 57, con 5 reportes en curso, recibe 429 en el sexto sin mirar la sesión ni abrir otra transacción", async () => {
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
      error: "Hay demasiados pedidos a la vez. Probá de nuevo en un momento.",
    });
    expect(requireSession).toHaveBeenCalledTimes(5);
    expect(prisma.$transaction).toHaveBeenCalledTimes(5);

    soltar();
    const respuestas = await Promise.all(enCurso);
    expect(respuestas.map((r) => r.status)).toEqual([201, 201, 201, 201, 201]);
  });
});
