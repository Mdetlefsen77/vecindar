import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "1", role: "VECINO" } }),
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/api/guard", () => ({ getUserId: vi.fn(() => "1") }));
vi.mock("@/lib/vistas", () => ({ marcarSeccionVista: vi.fn() }));
vi.mock("./RequerimientosFiltros", () => ({ default: () => null }));
vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    usuario: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ verificado: true, pruebaHasta: null }),
    },
    configSLA: { findMany: vi.fn().mockResolvedValue([]) },
    requerimiento: { findMany: vi.fn().mockResolvedValue([]) },
  },
}));

import RequerimientosPage from "./page";

describe("/requerimientos", () => {
  it("I-256 el link '+ Nuevo pedido' tiene min-h-[48px] y text-base, y no text-sm", async () => {
    const html = renderToStaticMarkup(
      await RequerimientosPage({ searchParams: Promise.resolve({}) }),
    );

    const m = html.match(/<a [^>]*href="\/requerimientos\/nuevo"[^>]*>/);
    expect(m).not.toBeNull();
    const c = m![0].match(/class="([^"]*)"/);
    expect(c).not.toBeNull();
    const clases = c![1].split(" ");
    expect(clases).toContain("min-h-[48px]");
    expect(clases).toContain("text-base");
    expect(clases).not.toContain("text-sm");
  });
});
