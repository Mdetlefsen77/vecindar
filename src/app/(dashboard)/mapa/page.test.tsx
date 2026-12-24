import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("@/app/(dashboard)/mapa/MapaCliente", () => ({
  default: () => null,
}));
vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    usuario: { findUnique: vi.fn().mockResolvedValue(null) },
    oficio: { findMany: vi.fn().mockResolvedValue([]) },
    categoriaOficio: { findUnique: vi.fn().mockResolvedValue(null) },
    reporteClima: { findMany: vi.fn().mockResolvedValue([]) },
  },
}));

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma/client";
import MapaPage from "@/app/(dashboard)/mapa/page";

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

function conSesion(role: string) {
  vi.mocked(auth).mockResolvedValue({ user: { id: "42", role } } as never);
}

function abrir(query: { capa?: string } = {}) {
  return MapaPage({ searchParams: Promise.resolve(query) });
}

describe("MapaPage", () => {
  it("I-443: sin sesión redirige a /login sin consultar nada", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);

    await expect(abrir()).rejects.toThrow("NEXT_REDIRECT");

    expect(redirect).toHaveBeenCalledWith("/login");
    expect(prisma.usuario.findUnique).not.toHaveBeenCalled();
    expect(prisma.oficio.findMany).not.toHaveBeenCalled();
    expect(prisma.categoriaOficio.findUnique).not.toHaveBeenCalled();
    expect(prisma.reporteClima.findMany).not.toHaveBeenCalled();
  });

  it("I-474: con la cuenta desaprobada redirige a /cuenta-no-aprobada sin consultar los datos del mapa", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "23", role: "VECINO" },
    } as never);
    vi.mocked(prisma.usuario.findUnique).mockResolvedValueOnce({
      verificado: false,
    } as never);

    await expect(abrir()).rejects.toThrow("NEXT_REDIRECT");

    expect(redirect).toHaveBeenCalledWith("/cuenta-no-aprobada");
    // Una sola búsqueda de usuario: la de la cuenta, no la del lote.
    expect(prisma.usuario.findUnique).toHaveBeenCalledTimes(1);
    expect(prisma.usuario.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 23 } }),
    );
    expect(prisma.oficio.findMany).not.toHaveBeenCalled();
    expect(prisma.reporteClima.findMany).not.toHaveBeenCalled();
  });

  it("I-444: busca el lote del usuario de la sesión y lo pasa con los oficios", async () => {
    conSesion("VECINO");
    // Primero la cuenta (aprobada) y después el lote, que es solo del 42.
    vi.mocked(prisma.usuario.findUnique)
      .mockResolvedValueOnce({ verificado: true } as never)
      .mockImplementationOnce((({ where }: { where: { id: number } }) =>
        Promise.resolve(
          where.id === 42 ? { lote: { numero: "12" } } : null,
        )) as never);
    vi.mocked(prisma.oficio.findMany).mockResolvedValueOnce([
      {
        id: 7,
        titulo: "Electricista matriculado",
        categoria: { nombre: "Electricidad", grupo: "HOGAR" },
        usuario: { lote: { manzana: { numero: "5" } } },
        _count: { recomendaciones: 3 },
      },
    ] as never);

    const { props } = await abrir();

    expect(prisma.usuario.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 42 } }),
    );
    expect(props.miLote).toBe("12");
    expect(props.oficios).toEqual([
      {
        id: 7,
        titulo: "Electricista matriculado",
        categoria: "Electricidad",
        emoji: "🔨",
        manzana: "5",
        recomendaciones: 3,
      },
    ]);
  });

  it.each([
    ["ADMIN", true],
    ["SEGURIDAD", true],
    ["VECINO", false],
    ["REFERENTE_MANZANA", false],
    ["TESORERO", false],
  ])("I-451: con el rol %s, verSos y detalleLotes son %s", async (rol, ve) => {
    conSesion(rol);

    const { props } = await abrir();

    expect({
      verSos: props.verSos,
      detalleLotes: props.detalleLotes,
    }).toEqual({ verSos: ve, detalleLotes: ve });
  });

  it.each([
    [undefined, false],
    ["otra", false],
    ["oficios", true],
  ])("I-451: con capa %s, soloOficios es %s", async (capa, solo) => {
    conSesion("VECINO");

    const { props } = await abrir({ capa });

    expect(props.soloOficios).toBe(solo);
  });

  it("I-447: trae los reportes de las últimas 24 horas y pasa solo los datos del pin", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-23T18:00:00-03:00"));
    conSesion("VECINO");
    const granizo = {
      id: 2,
      tipo: "GRANIZO",
      detalle: "Piedras chicas",
      imagenes: ["https://x.supabase.co/a.jpg"],
      latitud: -31.495,
      longitud: -64.182,
      createdAt: new Date("2026-12-23T17:55:00-03:00"),
    };
    const calle = {
      id: 1,
      tipo: "CALLE_ANEGADA",
      detalle: null,
      imagenes: [],
      latitud: -31.499,
      longitud: -64.186,
      createdAt: new Date("2026-12-23T12:00:00-03:00"),
    };
    const autor = { nombre: "Ana", apellido: "Pérez" };
    vi.mocked(prisma.reporteClima.findMany).mockResolvedValueOnce([
      { ...granizo, autorId: 42, autor },
      { ...calle, autorId: 7, autor },
    ] as never);

    const { props } = await abrir();

    expect(prisma.reporteClima.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { createdAt: { gt: new Date("2026-12-22T18:00:00-03:00") } },
        orderBy: { createdAt: "desc" },
        // Exacto: un campo de más, como `autorId`, se leería de la base.
        select: {
          id: true,
          tipo: true,
          detalle: true,
          imagenes: true,
          latitud: true,
          longitud: true,
          createdAt: true,
        },
      }),
    );
    expect(props.reportes).toEqual([granizo, calle]);
  });
});
