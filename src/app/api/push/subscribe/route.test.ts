import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/guard", () => ({
  requireSession: vi.fn(),
  getUserId: vi.fn(),
}));
vi.mock("@/lib/prisma/client", () => ({
  prisma: { pushSubscription: { upsert: vi.fn() } },
}));

import { NextRequest } from "next/server";
import { requireSession } from "@/lib/api/guard";
import { prisma } from "@/lib/prisma/client";
import { POST } from "@/app/api/push/subscribe/route";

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
  it("I-491 · una dirección de un servicio desconocido responde 400 y no guarda nada", async () => {
    const res = await POST(
      pedido({
        endpoint: "https://evil.com/x",
        keys: { p256dh: "a", auth: "b" },
      }),
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error:
        "Este navegador usa un servicio de notificaciones que la app no reconoce.",
    });
    expect(prisma.pushSubscription.upsert).not.toHaveBeenCalled();
  });
});
