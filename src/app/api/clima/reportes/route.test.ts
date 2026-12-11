import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/guard", () => ({
  requireSession: vi.fn(),
  getUserId: vi.fn(),
}));
vi.mock("@/lib/prisma/client", () => ({
  prisma: { reporteClima: { count: vi.fn(), create: vi.fn() } },
}));

import { NextRequest, NextResponse } from "next/server";
import { requireSession, getUserId } from "@/lib/api/guard";
import { prisma } from "@/lib/prisma/client";
import { POST } from "@/app/api/clima/reportes/route";

function pedido(body: unknown) {
  return new NextRequest("http://localhost/api/clima/reportes", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireSession).mockResolvedValue({ session: {} } as never);
  vi.mocked(getUserId).mockReturnValue(7);
  vi.mocked(prisma.reporteClima.count).mockResolvedValue(0 as never);
});

describe("POST /api/clima/reportes", () => {
  it("I-372 · un reporte válido responde 201 con el reporte guardado y el autor es el usuario de la sesión", async () => {
    vi.mocked(getUserId).mockReturnValue(42);
    const createdAt = new Date("2026-12-11T15:00:00.000Z");
    vi.mocked(prisma.reporteClima.create).mockResolvedValue({
      id: 9,
      autorId: 42,
      tipo: "GRANIZO",
      detalle: "Piedras chicas",
      foto: null,
      latitud: -31.496,
      longitud: -64.2777,
      createdAt,
    } as never);

    const res = await POST(
      pedido({
        tipo: "GRANIZO",
        detalle: "Piedras chicas",
        latitud: -31.496,
        longitud: -64.2777,
      }),
    );

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      id: 9,
      tipo: "GRANIZO",
      detalle: "Piedras chicas",
      foto: null,
      latitud: -31.496,
      longitud: -64.2777,
      createdAt: createdAt.toISOString(),
    });
    expect(prisma.reporteClima.create).toHaveBeenCalledWith({
      data: {
        autorId: 42,
        tipo: "GRANIZO",
        detalle: "Piedras chicas",
        foto: null,
        latitud: -31.496,
        longitud: -64.2777,
      },
    });
  });

  it("I-373 · sin sesión responde 401 y no llama a create ni a count", async () => {
    vi.mocked(requireSession).mockResolvedValue({
      response: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    } as never);

    const res = await POST(
      pedido({ tipo: "GRANIZO", latitud: -31.496, longitud: -64.2777 }),
    );

    expect(res.status).toBe(401);
    expect(prisma.reporteClima.create).not.toHaveBeenCalled();
    expect(prisma.reporteClima.count).not.toHaveBeenCalled();
  });
});
