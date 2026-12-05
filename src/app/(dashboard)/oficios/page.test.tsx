import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    oficio: { findMany: vi.fn() },
    categoriaOficio: { findMany: vi.fn() },
    promoOficio: { findMany: vi.fn() },
    usuario: { findUnique: vi.fn() },
  },
}));
vi.mock("@/lib/api/guard", () => ({
  getUserId: vi.fn(() => "u1"),
  parseId: vi.fn(() => null),
}));

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma/client";
import OficiosPage from "@/app/(dashboard)/oficios/page";

function oficioSinRecomendaciones() {
  return {
    id: 7,
    titulo: "Plomería en general",
    descripcion: "Arreglos de cañerías",
    imagenes: [],
    categoria: { nombre: "Plomero", grupo: "HOGAR" },
    usuario: {
      nombre: "Ana",
      apellido: "Paz",
      lote: { manzana: { numero: 2 } },
    },
    promo: null,
    _count: { recomendaciones: 0 },
  };
}

async function render() {
  const jsx = await OficiosPage({ searchParams: Promise.resolve({}) });
  return renderToStaticMarkup(jsx);
}

describe("/oficios", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(prisma.oficio.findMany)
      .mockResolvedValueOnce([oficioSinRecomendaciones()] as never)
      .mockResolvedValueOnce([] as never);
    vi.mocked(prisma.categoriaOficio.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.promoOficio.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.usuario.findUnique).mockResolvedValue(null as never);
  });

  it("I-276 'Sin recomendaciones todavía' tiene text-gray-500 y no text-gray-400", async () => {
    const html = await render();
    const clases = html.match(
      /<p class="([^"]*)">\s*Sin recomendaciones todavía/,
    )?.[1];
    expect(clases?.split(" ")).toContain("text-gray-500");
    expect(clases?.split(" ")).not.toContain("text-gray-400");
  });
});
