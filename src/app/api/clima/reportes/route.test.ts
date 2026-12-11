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

  it.each(["GRANIZO", "LLUVIA_FUERTE", "VIENTO_FUERTE", "CALLE_ANEGADA"])(
    "I-374 · el tipo %s responde 201 con ese tipo",
    async (tipo) => {
      vi.mocked(prisma.reporteClima.create).mockImplementation((async ({
        data,
      }: {
        data: object;
      }) => ({
        id: 1,
        createdAt: new Date("2026-12-11T15:00:00.000Z"),
        ...data,
      })) as never);

      const res = await POST(
        pedido({ tipo, detalle: "x", latitud: -31.496, longitud: -64.2777 }),
      );

      expect(res.status).toBe(201);
      expect((await res.json()).tipo).toBe(tipo);
    },
  );

  it.each([
    ["TORMENTA", { tipo: "TORMENTA" }],
    ["vacío", { tipo: "" }],
    ["en minúsculas", { tipo: "granizo" }],
    ["ausente", {}],
  ])(
    "I-374 · el tipo %s responde 400 con 'Elegí qué pasa.' y no guarda",
    async (_caso, tipo) => {
      const res = await POST(
        pedido({ ...tipo, detalle: "x", latitud: -31.496, longitud: -64.2777 }),
      );

      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("Elegí qué pasa.");
      expect(prisma.reporteClima.create).not.toHaveBeenCalled();
    },
  );

  const SIN_PUNTO = "Marcá en el mapa dónde es, dentro del barrio.";
  const base = {
    tipo: "GRANIZO",
    detalle: "x",
    latitud: -31.496,
    longitud: -64.2777,
  };

  it.each([
    ["latitud mínima", { latitud: -31.5025 }],
    ["latitud máxima", { latitud: -31.49 }],
    ["longitud mínima", { longitud: -64.283 }],
    ["longitud máxima", { longitud: -64.272 }],
  ])("I-375 · el borde %s responde 201", async (_caso, punto) => {
    vi.mocked(prisma.reporteClima.create).mockImplementation((async ({
      data,
    }: {
      data: object;
    }) => ({
      id: 1,
      createdAt: new Date("2026-12-11T15:00:00.000Z"),
      ...data,
    })) as never);

    const res = await POST(pedido({ ...base, ...punto }));

    expect(res.status).toBe(201);
  });

  it.each([
    ["latitud bajo el borde", { latitud: -31.5026 }],
    ["latitud sobre el borde", { latitud: -31.4899 }],
    ["longitud bajo el borde", { longitud: -64.2831 }],
    ["longitud sobre el borde", { longitud: -64.2719 }],
    ["latitud en texto", { latitud: "-31.4960" }],
    ["latitud null", { latitud: null }],
    ["latitud ausente", { latitud: undefined }],
    ["longitud en texto", { longitud: "-64.2777" }],
    ["longitud null", { longitud: null }],
    ["longitud ausente", { longitud: undefined }],
  ])(
    "I-375 · %s responde 400 con el mensaje del punto y no guarda",
    async (_caso, punto) => {
      const res = await POST(pedido({ ...base, ...punto }));

      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe(SIN_PUNTO);
      expect(prisma.reporteClima.create).not.toHaveBeenCalled();
    },
  );
  const eco = () =>
    vi.mocked(prisma.reporteClima.create).mockImplementation((async ({
      data,
    }: {
      data: object;
    }) => ({
      id: 1,
      createdAt: new Date("2026-12-11T15:00:00.000Z"),
      ...data,
    })) as never);

  it.each([
    ["ausente", undefined, null],
    ["vacío", "", null],
    ["solo espacios", "   ", null],
    ["con espacios alrededor", "  Piedras  ", "Piedras"],
    ["de 300 caracteres", "a".repeat(300), "a".repeat(300)],
  ])(
    "I-376 · el detalle %s responde 201 con el detalle guardado",
    async (_caso, detalle, guardado) => {
      eco();

      const res = await POST(pedido({ ...base, detalle }));

      expect(res.status).toBe(201);
      expect((await res.json()).detalle).toBe(guardado);
      expect(prisma.reporteClima.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ detalle: guardado }),
      });
    },
  );

  it("I-376 · el detalle de 301 caracteres responde 400 con 'El detalle es demasiado largo.' y no guarda", async () => {
    const res = await POST(pedido({ ...base, detalle: "a".repeat(301) }));

    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("El detalle es demasiado largo.");
    expect(prisma.reporteClima.create).not.toHaveBeenCalled();
  });
});
