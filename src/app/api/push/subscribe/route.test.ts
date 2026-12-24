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

// Base simulada: `filas` es lo confirmado. Se escribe solo por `tx`, que trabaja
// sobre una copia y la confirma si la transacción termina bien.
let filas: Fila[];

function transaccion(copia: Fila[]) {
  return {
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
        const fila = copia.find((f) => f.endpoint === where.endpoint);
        if (fila) return Object.assign(fila, update);
        const nueva = {
          id: Math.max(0, ...copia.map((f) => f.id)) + 1,
          ultimoUso: new Date(),
          createdAt: new Date(),
          ...create,
        };
        copia.push(nueva);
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
      }) =>
        copia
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
          .slice(skip),
      deleteMany: async ({ where }: { where: { id: { in: number[] } } }) => {
        for (const id of where.id.in) {
          copia.splice(
            copia.findIndex((f) => f.id === id),
            1,
          );
        }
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
  vi.mocked(prisma.pushSubscription.upsert).mockImplementation(
    fueraDeLaTransaccion,
  );
  vi.mocked(prisma.pushSubscription.deleteMany).mockImplementation(
    fueraDeLaTransaccion,
  );
  vi.mocked(prisma.$transaction).mockImplementation((async (
    cb: (tx: unknown) => Promise<unknown>,
  ) => {
    const copia = filas.map((f) => ({ ...f }));
    const resultado = await cb(transaccion(copia));
    filas = copia;
    return resultado;
  }) as never);
});

afterEach(() => {
  vi.useRealTimers();
});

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
