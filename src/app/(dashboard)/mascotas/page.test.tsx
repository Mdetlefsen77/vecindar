import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    usuario: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ verificado: true, pruebaHasta: null }),
    },
    mascotaPerdida: { findMany: vi.fn() },
  },
}));
vi.mock("@/lib/api/guard", () => ({ getUserId: vi.fn(() => "u1") }));
vi.mock("@/lib/vistas", () => ({ marcarSeccionVista: vi.fn() }));
vi.mock("./MascotasFiltros", () => ({ default: () => null }));

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma/client";
import MascotasPage from "@/app/(dashboard)/mascotas/page";

function alerta() {
  return {
    id: 5,
    tipo: "PERDIDA",
    estado: true,
    nombre: "Firulais",
    descripcion: "Perro marrón con collar rojo",
    zona: "Cerca de la plaza",
    foto: null,
    createdAt: new Date("2026-11-01T12:00:00Z"),
    usuario: {
      nombre: "Ana",
      apellido: "Paz",
      lote: { numero: 3, manzana: { numero: 2 } },
    },
  };
}

async function render() {
  const jsx = await MascotasPage({ searchParams: Promise.resolve({}) });
  return renderToStaticMarkup(jsx);
}

describe("/mascotas", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(prisma.mascotaPerdida.findMany).mockResolvedValue([
      alerta(),
    ] as never);
  });

  it("I-262 el contador '· 1 buscando' tiene text-orange-700 y no text-orange-600", async () => {
    const html = await render();
    const clases = html.match(/<span class="([^"]*)">\s*· 1 buscando/)?.[1];
    expect(clases?.split(" ")).toContain("text-orange-700");
    expect(clases?.split(" ")).not.toContain("text-orange-600");
  });

  it("I-263 el enlace '+ Publicar' tiene inline-flex, items-center, text-base y min-h-[48px] y no text-sm", async () => {
    const html = await render();
    const clases = html.match(
      /<a [^>]*class="([^"]*)"[^>]*>\s*\+ Publicar/,
    )?.[1];
    expect(clases?.split(" ")).toContain("inline-flex");
    expect(clases?.split(" ")).toContain("items-center");
    expect(clases?.split(" ")).toContain("text-base");
    expect(clases?.split(" ")).toContain("min-h-[48px]");
    expect(clases?.split(" ")).not.toContain("text-sm");
  });
});
