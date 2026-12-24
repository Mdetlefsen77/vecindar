import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/guard", () => ({
  requireSession: vi.fn(),
  getUserId: vi.fn(),
}));
vi.mock("@/lib/prisma/client", () => ({
  prisma: { pushSubscription: { upsert: vi.fn(), deleteMany: vi.fn() } },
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

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireSession).mockResolvedValue({ session: {} } as never);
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
    expect(prisma.pushSubscription.upsert).not.toHaveBeenCalled();
  });

  it.each([
    {
      usuarioId: 42,
      endpoint: "https://fcm.googleapis.com/x",
      keys: { p256dh: "a", auth: "b" },
    },
    {
      usuarioId: 57,
      endpoint: "https://web.push.apple.com/y",
      keys: { p256dh: "c", auth: "d" },
    },
  ])(
    "I-495 · usuario $usuarioId: responde 201 y guarda la dirección con sus claves",
    async ({ usuarioId, endpoint, keys }) => {
      vi.mocked(getUserId).mockReturnValue(usuarioId);

      const res = await POST(pedido({ endpoint, keys }));

      expect(res.status).toBe(201);
      expect(prisma.pushSubscription.upsert).toHaveBeenCalledWith({
        where: { endpoint },
        update: { ...keys, usuarioId },
        create: { usuarioId, endpoint, ...keys },
      });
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
      expect(prisma.pushSubscription.upsert).not.toHaveBeenCalled();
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
