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
  },
}));

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma/client";
import MapaPage from "@/app/(dashboard)/mapa/page";

afterEach(() => {
  vi.clearAllMocks();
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
  });

  it("I-444: busca el lote del usuario de la sesión y lo pasa con los oficios", async () => {
    conSesion("VECINO");
    vi.mocked(prisma.usuario.findUnique).mockResolvedValueOnce({
      lote: { numero: "12" },
    } as never);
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
});
