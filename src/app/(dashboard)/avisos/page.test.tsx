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
    usuario: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ verificado: true, pruebaHasta: null }),
    },
    aviso: { findMany: vi.fn() },
  },
}));
vi.mock("@/lib/api/guard", () => ({ getUserId: vi.fn(() => "u1") }));
vi.mock("@/components/avisos/AccionesAviso", () => ({ default: () => null }));
vi.mock("@/components/notificaciones-externas/CompartirEnGrupo", () => ({
  default: vi.fn(() => null),
}));

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma/client";
import CompartirEnGrupo from "@/components/notificaciones-externas/CompartirEnGrupo";
import AvisosPage from "@/app/(dashboard)/avisos/page";

function aviso(imagenes: string[]) {
  return {
    id: 1,
    autorId: "u2",
    tipo: "PERRO_SUELTO",
    ubicacion: "Esquina de la plaza",
    detalle: null,
    imagenes,
    venceAt: new Date("2099-01-01T00:00:00Z"),
    createdAt: new Date("2026-12-05T12:00:00Z"),
    autor: { nombre: "Ana", apellido: "Paz" },
    confirmaciones: [],
  };
}

async function render() {
  return renderToStaticMarkup(await AvisosPage());
}

describe("/avisos", () => {
  beforeEach(() => {
    vi.mocked(CompartirEnGrupo).mockClear();
    vi.mocked(auth).mockResolvedValue({
      user: { id: "u1", role: "VECINO" },
    } as never);
  });

  it("I-283 · un aviso de 2 fotos muestra dos imágenes en orden, cada una en un enlace a su URL, con alt numerado", async () => {
    const urls = [
      "https://abc.supabase.co/storage/a.jpg",
      "https://abc.supabase.co/storage/b.jpg",
    ];
    vi.mocked(prisma.aviso.findMany).mockResolvedValue([aviso(urls)] as never);
    const html = await render();
    const enlaces = [
      ...html.matchAll(
        /<a [^>]*href="([^"]*)"[^>]*>\s*<img [^>]*alt="([^"]*)"/g,
      ),
    ];
    expect(enlaces.map((m) => [m[1], m[2]])).toEqual([
      [urls[0], "Foto 1 de 2 del aviso: Perro suelto"],
      [urls[1], "Foto 2 de 2 del aviso: Perro suelto"],
    ]);
  });

  it("I-284 · un aviso con imagenes vacía muestra su tarjeta sin imágenes ni enlaces de foto", async () => {
    vi.mocked(prisma.aviso.findMany).mockResolvedValue([aviso([])] as never);
    const html = await render();
    expect(html).toContain("Esquina de la plaza");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("Foto");
    expect(html).not.toContain('target="_blank"');
  });

  it("I-286 · un aviso de 1 foto muestra una imagen en un enlace a su URL, con alt sin número", async () => {
    const url = "https://abc.supabase.co/storage/a.jpg";
    vi.mocked(prisma.aviso.findMany).mockResolvedValue([aviso([url])] as never);
    const html = await render();
    const enlaces = [
      ...html.matchAll(
        /<a [^>]*href="([^"]*)"[^>]*>\s*<img [^>]*alt="([^"]*)"/g,
      ),
    ];
    expect(enlaces.map((m) => [m[1], m[2]])).toEqual([
      [url, "Foto del aviso: Perro suelto"],
    ]);
  });

  it("I-285 · el botón de compartir recibe las 2 fotos del aviso en orden", async () => {
    const urls = [
      "https://abc.supabase.co/storage/a.jpg",
      "https://abc.supabase.co/storage/b.jpg",
    ];
    vi.mocked(prisma.aviso.findMany).mockResolvedValue([aviso(urls)] as never);
    await render();
    expect(vi.mocked(CompartirEnGrupo)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(CompartirEnGrupo).mock.calls[0][0]).toMatchObject({
      imagenes: urls,
    });
  });

  it("I-289 · cada imagen lleva en su src la URL de su propia foto", async () => {
    const urls = [
      "https://abc.supabase.co/storage/a.jpg",
      "https://abc.supabase.co/storage/b.jpg",
    ];
    vi.mocked(prisma.aviso.findMany).mockResolvedValue([aviso(urls)] as never);
    const html = await render();
    const srcs = [...html.matchAll(/<img [^>]*?\bsrc="([^"]*)"/g)].map((m) =>
      new URL(
        m[1].replaceAll("&amp;", "&"),
        "http://localhost",
      ).searchParams.get("url"),
    );
    expect(srcs).toEqual(urls);
  });

  it("I-290 · con 3 fotos el alt de la tercera es Foto 3 de 3", async () => {
    const urls = ["a", "b", "c"].map(
      (n) => `https://abc.supabase.co/storage/${n}.jpg`,
    );
    vi.mocked(prisma.aviso.findMany).mockResolvedValue([aviso(urls)] as never);
    const html = await render();
    const alts = [...html.matchAll(/<img [^>]*?\balt="([^"]*)"/g)].map(
      (m) => m[1],
    );
    expect(alts[2]).toBe("Foto 3 de 3 del aviso: Perro suelto");
  });
});
