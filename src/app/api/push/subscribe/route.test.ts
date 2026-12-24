import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/guard", () => ({
  requireSession: vi.fn(),
  getUserId: vi.fn(),
}));
vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    pushSubscription: {
      upsert: vi.fn(),
      findMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

import { NextRequest } from "next/server";
import { encode } from "next-auth/jwt";
import { getUserId, requireSession } from "@/lib/api/guard";
import { prisma } from "@/lib/prisma/client";
import { DELETE, POST } from "@/app/api/push/subscribe/route";

function pedido(body: unknown) {
  return new NextRequest("http://localhost/api/push/subscribe", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

type Fila = {
  id: number;
  usuarioId: number;
  endpoint: string;
  p256dh: string;
  auth: string;
  ultimoUso: Date;
  createdAt: Date;
};

// Base simulada: se escribe solo por `tx`, sobre `filas`, así que un pedido ve lo
// que otro todavía no confirmó. Si la transacción falla, `filas` vuelve atrás.
let filas: Fila[];
// Lo que hizo cada transacción, en orden
let transacciones: string[][];
let fallaElBorrado: boolean;
// Lo que otro pedido confirma entre que se elige qué sale y el borrado
let antesDelBorrado: () => void;

// `$executeRaw` es un mutex por clave: cada bloqueo dura hasta que termina su
// transacción
function transaccion(
  pasos: string[],
  colas: Map<string, Promise<void>>,
  liberar: (() => void)[],
) {
  return {
    $executeRaw: async (sql: TemplateStringsArray, ...claves: number[]) => {
      const clave = claves.join(",");
      const previa = colas.get(clave);
      colas.set(clave, new Promise<void>((r) => liberar.push(r)));
      await previa;
      // Anotado con el turno ya obtenido: sin `await`, la ruta se adelanta
      pasos.push(`${sql.join("?")} ${claves.join(",")}`);
    },
    pushSubscription: {
      upsert: async ({
        where,
        update,
        create,
      }: {
        where: { endpoint: string };
        update: Partial<Fila>;
        create: Pick<Fila, "usuarioId" | "endpoint" | "p256dh" | "auth">;
      }) => {
        pasos.push("upsert");
        const fila = filas.find((f) => f.endpoint === where.endpoint);
        if (fila) return Object.assign(fila, update);
        const nueva = {
          id: Math.max(0, ...filas.map((f) => f.id)) + 1,
          ultimoUso: new Date(),
          createdAt: new Date(),
          ...create,
        };
        filas.push(nueva);
        return nueva;
      },
      findMany: async ({
        where,
        orderBy,
        skip,
      }: {
        where: { usuarioId?: number; endpoint?: { not: string } };
        orderBy: Partial<Record<"id" | "ultimoUso", "asc" | "desc">>[];
        skip: number;
      }) => {
        pasos.push("findMany");
        return filas
          .filter(
            (f) =>
              (where.usuarioId === undefined ||
                f.usuarioId === where.usuarioId) &&
              f.endpoint !== where.endpoint?.not,
          )
          .sort((a, b) => {
            for (const criterio of orderBy) {
              const [[campo, sentido]] = Object.entries(criterio) as [
                ["id" | "ultimoUso", "asc" | "desc"],
              ];
              const resta = Number(a[campo]) - Number(b[campo]);
              if (resta) return sentido === "asc" ? resta : -resta;
            }
            return 0;
          })
          .slice(skip);
      },
      deleteMany: async ({
        where,
      }: {
        where: { id: { in: number[] }; usuarioId?: number };
      }) => {
        pasos.push("deleteMany");
        antesDelBorrado();
        if (fallaElBorrado) throw new Error("falló el borrado");
        filas = filas.filter(
          (f) =>
            !where.id.in.includes(f.id) ||
            (where.usuarioId !== undefined && f.usuarioId !== where.usuarioId),
        );
      },
    },
  };
}

function fueraDeLaTransaccion(): never {
  throw new Error("escritura fuera de la transacción");
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireSession).mockResolvedValue({ session: {} } as never);
  filas = [];
  fallaElBorrado = false;
  antesDelBorrado = () => {};
  vi.mocked(prisma.pushSubscription.upsert).mockImplementation(
    fueraDeLaTransaccion,
  );
  vi.mocked(prisma.pushSubscription.deleteMany).mockImplementation(
    fueraDeLaTransaccion,
  );
  transacciones = [];
  const colas = new Map<string, Promise<void>>();
  vi.mocked(prisma.$transaction).mockImplementation((async (
    cb: (tx: unknown) => Promise<unknown>,
  ) => {
    const previas = filas.map((f) => ({ ...f }));
    const pasos: string[] = [];
    transacciones.push(pasos);
    const liberar: (() => void)[] = [];
    try {
      return await cb(transaccion(pasos, colas, liberar));
    } catch (error) {
      filas = previas;
      throw error;
    } finally {
      liberar.forEach((soltar) => soltar());
    }
  }) as never);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

function guardada(id: number, usuarioId: number, ultimoUso: string): Fila {
  return {
    id,
    usuarioId,
    endpoint: `https://fcm.googleapis.com/${id}`,
    p256dh: "a",
    auth: "b",
    ultimoUso: new Date(ultimoUso),
    createdAt: new Date(ultimoUso),
  };
}

function registrar(nombre: string | number) {
  return POST(
    pedido({
      endpoint: `https://fcm.googleapis.com/${nombre}`,
      keys: { p256dh: "a", auth: "b" },
    }),
  );
}

// Qué dispositivo quedó en qué cuenta
function quedan() {
  return filas.map((f) => [f.endpoint.split("/").pop(), f.usuarioId]);
}

describe("POST /api/push/subscribe", () => {
  it("I-491, I-501 · una dirección de un servicio desconocido responde 400 y no guarda nada", async () => {
    const res = await POST(
      pedido({
        endpoint: "https://evil.com/x",
        keys: { p256dh: "a", auth: "b" },
      }),
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error:
        "Este navegador no es compatible con las notificaciones de la app. Probá con otro, como Chrome, o avisale al administrador.",
    });
    expect(filas).toEqual([]);
  });

  it.each([
    {
      usuarioId: 42,
      endpoint: "https://fcm.googleapis.com/x",
      keys: { p256dh: "a", auth: "b" },
      previas: [],
    },
    {
      usuarioId: 57,
      endpoint: "https://web.push.apple.com/y",
      keys: { p256dh: "c", auth: "d" },
      previas: [
        {
          id: 1,
          usuarioId: 42,
          endpoint: "https://web.push.apple.com/y",
          p256dh: "vieja",
          auth: "vieja",
          ultimoUso: new Date("2025-01-01"),
          createdAt: new Date("2025-01-01"),
        },
      ],
    },
  ])(
    "I-495 · usuario $usuarioId: responde 201 y guarda la dirección con sus claves",
    async ({ usuarioId, endpoint, keys, previas }) => {
      vi.mocked(getUserId).mockReturnValue(usuarioId);
      filas = previas;

      const res = await POST(pedido({ endpoint, keys }));

      expect(res.status).toBe(201);
      expect(filas).toEqual([
        expect.objectContaining({
          usuarioId,
          endpoint,
          ...keys,
          ultimoUso: expect.any(Date),
        }),
      ]);
    },
  );

  it("I-502 · con 5 dispositivos, registrar uno nuevo borra el que hace más no abre la app", async () => {
    vi.mocked(getUserId).mockReturnValue(42);
    filas = [
      { id: 1, ultimoUso: "2025-06-10", createdAt: "2025-01-01" },
      { id: 2, ultimoUso: "2025-06-05", createdAt: "2025-02-01" },
      { id: 3, ultimoUso: "2025-06-01", createdAt: "2025-03-01" },
      { id: 4, ultimoUso: "2025-06-20", createdAt: "2025-04-01" },
      { id: 5, ultimoUso: "2025-06-15", createdAt: "2025-05-01" },
    ].map(({ id, ultimoUso, createdAt }) => ({
      id,
      usuarioId: 42,
      endpoint: `https://fcm.googleapis.com/${id}`,
      p256dh: "a",
      auth: "b",
      ultimoUso: new Date(ultimoUso),
      createdAt: new Date(createdAt),
    }));

    const res = await POST(
      pedido({
        endpoint: "https://fcm.googleapis.com/nuevo",
        keys: { p256dh: "a", auth: "b" },
      }),
    );

    expect(res.status).toBe(201);
    expect(filas.map((f) => f.endpoint)).toEqual([
      "https://fcm.googleapis.com/1",
      "https://fcm.googleapis.com/2",
      "https://fcm.googleapis.com/4",
      "https://fcm.googleapis.com/5",
      "https://fcm.googleapis.com/nuevo",
    ]);
  });

  it.each([
    { caso: "uno guardado", numero: 3, guardados: [1, 2, 3, 4, 5] },
    { caso: "uno nuevo", numero: 6, guardados: [] },
  ])(
    "I-503 · $caso: queda con la hora del pedido como último uso, sin filas de más",
    async ({ numero, guardados }) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-03-15T10:30:00Z"));
      vi.mocked(getUserId).mockReturnValue(42);
      const antes = new Date("2025-06-01T00:00:00Z");
      filas = guardados.map((id) => ({
        id,
        usuarioId: 42,
        endpoint: `https://fcm.googleapis.com/${id}`,
        p256dh: "a",
        auth: "b",
        ultimoUso: antes,
        createdAt: antes,
      }));

      const res = await POST(
        pedido({
          endpoint: `https://fcm.googleapis.com/${numero}`,
          keys: { p256dh: "a", auth: "b" },
        }),
      );

      expect(res.status).toBe(201);
      expect(filas.map((f) => [f.endpoint, f.ultimoUso])).toEqual(
        (guardados.length ? guardados : [numero]).map((id) => [
          `https://fcm.googleapis.com/${id}`,
          id === numero ? new Date("2026-03-15T10:30:00Z") : antes,
        ]),
      );
    },
  );

  it.each([42, 57])(
    "I-504, I-513 · cuenta %i: dos dispositivos nuevos a la vez dejan 5, con los dos, y cada pedido bloquea la cuenta antes de leer o escribir",
    async (usuarioId) => {
      vi.mocked(getUserId).mockReturnValue(usuarioId);
      filas = [1, 2, 3, 4, 5].map((id) => ({
        id,
        usuarioId,
        endpoint: `https://fcm.googleapis.com/${id}`,
        p256dh: "a",
        auth: "b",
        ultimoUso: new Date(`2025-06-0${id}`),
        createdAt: new Date(`2025-06-0${id}`),
      }));

      const respuestas = await Promise.all(
        ["nuevo-a", "nuevo-b"].map((nombre) =>
          POST(
            pedido({
              endpoint: `https://fcm.googleapis.com/${nombre}`,
              keys: { p256dh: "a", auth: "b" },
            }),
          ),
        ),
      );

      expect(respuestas.map((r) => r.status)).toEqual([201, 201]);
      expect(filas.map((f) => f.endpoint).sort()).toEqual([
        "https://fcm.googleapis.com/3",
        "https://fcm.googleapis.com/4",
        "https://fcm.googleapis.com/5",
        "https://fcm.googleapis.com/nuevo-a",
        "https://fcm.googleapis.com/nuevo-b",
      ]);
      const bloqueo = `SELECT pg_advisory_xact_lock(?, ?) 51,${usuarioId}`;
      expect(transacciones.map((pasos) => pasos[0])).toEqual([
        bloqueo,
        bloqueo,
      ]);
    },
  );

  it("I-505 · con 4 dispositivos, registrar uno nuevo no borra ninguno", async () => {
    vi.mocked(getUserId).mockReturnValue(42);
    filas = [1, 2, 3, 4].map((id) => guardada(id, 42, `2025-06-0${id}`));

    const res = await registrar("nuevo");

    expect(res.status).toBe(201);
    expect(quedan()).toEqual([
      ["1", 42],
      ["2", 42],
      ["3", 42],
      ["4", 42],
      ["nuevo", 42],
    ]);
  });

  it("I-506 · con la misma fecha en los 5, sale el de id más bajo", async () => {
    vi.mocked(getUserId).mockReturnValue(42);
    filas = [3, 1, 5, 2, 4].map((id) => guardada(id, 42, "2025-06-01"));

    const res = await registrar("nuevo");

    expect(res.status).toBe(201);
    expect(quedan()).toEqual([
      ["3", 42],
      ["5", 42],
      ["2", 42],
      ["4", 42],
      ["nuevo", 42],
    ]);
  });

  it("I-507 · el que se registra queda aunque los otros 5 tengan un último uso posterior a la hora del servidor", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-15T10:30:00Z"));
    vi.mocked(getUserId).mockReturnValue(42);
    filas = [1, 2, 3, 4, 5].map((id) =>
      guardada(id, 42, `2026-03-15T10:3${id}:00Z`),
    );

    const res = await registrar("nuevo");

    expect(res.status).toBe(201);
    expect(quedan()).toEqual([
      ["2", 42],
      ["3", 42],
      ["4", 42],
      ["5", 42],
      ["nuevo", 42],
    ]);
  });

  it.each([
    { propios: [11, 12], quedanPropios: [11, 12] },
    { propios: [11, 12, 13, 14, 15], quedanPropios: [12, 13, 14, 15] },
  ])(
    "I-508 · la cuenta 57, con $propios.length, registra uno y los 5 de la cuenta 42, más antiguos, siguen todos",
    async ({ propios, quedanPropios }) => {
      vi.mocked(getUserId).mockReturnValue(57);
      filas = [
        ...[1, 2, 3, 4, 5].map((id) => guardada(id, 42, `2024-06-0${id}`)),
        ...propios.map((id) => guardada(id, 57, `2025-06-${id}`)),
      ];

      const res = await registrar("nuevo");

      expect(res.status).toBe(201);
      expect(quedan()).toEqual([
        ...[1, 2, 3, 4, 5].map((id) => [`${id}`, 42]),
        ...quedanPropios.map((id) => [`${id}`, 57]),
        ["nuevo", 57],
      ]);
    },
  );

  it.each([
    {
      caso: "uno nuevo",
      usuarioId: 42,
      nombre: "nuevo",
      esperadas: ["2", "4", "6", "8", "nuevo"],
    },
    {
      caso: "el más antiguo otra vez",
      usuarioId: 57,
      nombre: "3",
      esperadas: ["2", "3", "4", "6", "8"],
    },
  ])(
    "I-509 · con 8 dispositivos, registrar $caso deja 5: ese y los 4 de uso más reciente",
    async ({ usuarioId, nombre, esperadas }) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-03-15T10:30:00Z"));
      vi.mocked(getUserId).mockReturnValue(usuarioId);
      filas = [4, 8, 1, 6, 2, 7, 3, 5].map((dia, i) =>
        guardada(i + 1, usuarioId, `2025-06-0${dia}`),
      );

      const res = await registrar(nombre);

      expect(res.status).toBe(201);
      expect(quedan()).toEqual(esperadas.map((n) => [n, usuarioId]));
    },
  );

  it("I-510 · la cuenta 57 tiene 5 y registra uno de la 42: queda con 5, ese incluido, y la 42 pierde solo ese", async () => {
    vi.mocked(getUserId).mockReturnValue(57);
    filas = [
      ...[1, 2, 3, 4, 5].map((id) => guardada(id, 57, `2025-06-0${id}`)),
      ...[6, 7, 8].map((id) => guardada(id, 42, `2025-01-0${id}`)),
    ];

    const res = await registrar(6);

    expect(res.status).toBe(201);
    expect(quedan()).toEqual([
      ["2", 57],
      ["3", 57],
      ["4", 57],
      ["5", 57],
      ["6", 57],
      ["7", 42],
      ["8", 42],
    ]);
  });

  it("I-511 · si el borrado falla, el pedido falla y el dispositivo nuevo no queda guardado", async () => {
    vi.mocked(getUserId).mockReturnValue(42);
    filas = [1, 2, 3, 4, 5].map((id) => guardada(id, 42, `2025-06-0${id}`));
    fallaElBorrado = true;

    await expect(registrar("nuevo")).rejects.toThrow("falló el borrado");

    expect(quedan()).toEqual([1, 2, 3, 4, 5].map((id) => [`${id}`, 42]));
  });

  it("I-512 · el que iba a salir pasa a la cuenta 57 antes del borrado: la 57 lo conserva y la 42 queda con 5", async () => {
    vi.mocked(getUserId).mockReturnValue(42);
    filas = [1, 2, 3, 4, 5].map((id) => guardada(id, 42, `2025-06-0${id}`));
    antesDelBorrado = () => {
      filas[0].usuarioId = 57;
    };

    const res = await registrar("nuevo");

    expect(res.status).toBe(201);
    expect(quedan()).toEqual([
      ["1", 57],
      ["2", 42],
      ["3", 42],
      ["4", 42],
      ["5", 42],
      ["nuevo", 42],
    ]);
  });

  it.each([
    {
      caso: "sin claves",
      body: JSON.stringify({ endpoint: "https://fcm.googleapis.com/x" }),
    },
    {
      caso: "sin dirección",
      body: JSON.stringify({ keys: { p256dh: "a", auth: "b" } }),
    },
    { caso: "cuerpo que no es JSON", body: "no es JSON" },
    {
      caso: "dirección desconocida sin claves",
      body: JSON.stringify({ endpoint: "https://evil.com/x" }),
    },
    {
      caso: "dirección vacía",
      body: JSON.stringify({ endpoint: "", keys: { p256dh: "a", auth: "b" } }),
    },
  ])(
    "I-496 · $caso: responde 400 con datos inválidos y no guarda nada",
    async ({ body }) => {
      const res = await POST(
        new NextRequest("http://localhost/api/push/subscribe", {
          method: "POST",
          body,
        }),
      );

      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({
        error: "Datos de suscripción inválidos.",
      });
      expect(filas).toEqual([]);
    },
  );
});

describe("POST /api/push/subscribe · pedidos a la vez", () => {
  const SECRET = "secreto-de-prueba-HU-52";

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
    return POST(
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

  it("I-514 · la cuenta 42, con 5 registros en curso, recibe 429 en el sexto sin mirar la sesión ni abrir otra transacción", async () => {
    vi.stubEnv("AUTH_SECRET", SECRET);
    vi.mocked(getUserId).mockReturnValue(42);
    // Las primeras 5 transacciones no empiezan hasta que el test las suelta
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
        return transaccionSimulada(cb);
      }) as never);
    }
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

  it("I-517 · la cuenta 57, con 5 registros en curso que fallan y otros 3 cortados con 429, después tiene otra vez 5 lugares y no más", async () => {
    vi.stubEnv("AUTH_SECRET", SECRET);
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
});

describe("DELETE /api/push/subscribe", () => {
  it.each([
    { usuarioId: 42, endpoint: "https://evil.com/x" },
    { usuarioId: 57, endpoint: "https://fcm.googleapis.com/x" },
  ])(
    "I-497 · usuario $usuarioId: responde 200 y borra solo la de su cuenta",
    async ({ usuarioId, endpoint }) => {
      vi.mocked(getUserId).mockReturnValue(usuarioId);
      vi.mocked(prisma.pushSubscription.deleteMany).mockResolvedValue({
        count: 1,
      });

      const res = await DELETE(
        new NextRequest("http://localhost/api/push/subscribe", {
          method: "DELETE",
          body: JSON.stringify({ endpoint }),
        }),
      );

      expect(res.status).toBe(200);
      expect(prisma.pushSubscription.deleteMany).toHaveBeenCalledWith({
        where: { endpoint, usuarioId },
      });
    },
  );
});
