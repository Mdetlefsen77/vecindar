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
      findMany: vi.fn(),
      findUnique: vi
        .fn()
        .mockResolvedValue({ verificado: true, pruebaHasta: null }),
    },
  },
}));
vi.mock("./UsuariosFiltros", () => ({ default: () => null }));

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma/client";
import AdminUsuariosPage from "@/app/(dashboard)/admin/usuarios/page";

function usuarioPendiente() {
  return {
    id: "u2",
    nombre: "Luis",
    apellido: "Gómez",
    email: "luis@ejemplo.com",
    telefono: null,
    rol: "VECINO",
    verificado: false,
    pruebaHasta: null,
    origenRegistro: null,
    invitadoPor: null,
    createdAt: new Date("2026-11-01T12:00:00Z"),
    ultimoLoginAt: null,
    ultimaActividadAt: null,
    lote: { numero: 3, manzana: { numero: 2, zona: "A" } },
    _count: { incidentes: 0, requerimientos: 0 },
  };
}

async function render() {
  const jsx = await AdminUsuariosPage({ searchParams: Promise.resolve({}) });
  return renderToStaticMarkup(jsx);
}

describe("/admin/usuarios", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "u1", role: "ADMIN" },
    } as never);
    vi.mocked(prisma.usuario.findMany).mockResolvedValue([
      usuarioPendiente(),
    ] as never);
  });

  it("I-273 el contador '· 1 pendiente' tiene text-amber-800 y no text-amber-600", async () => {
    const html = await render();
    const clases = html.match(/<span class="([^"]*)">\s*· 1 pendiente/)?.[1];
    expect(clases?.split(" ")).toContain("text-amber-800");
    expect(clases?.split(" ")).not.toContain("text-amber-600");
  });
});
