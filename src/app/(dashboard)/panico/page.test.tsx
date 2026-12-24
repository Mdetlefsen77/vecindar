import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "1", role: "SEGURIDAD" } }),
}));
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
    alertaPanico: { findMany: vi.fn().mockResolvedValue([]) },
  },
}));
vi.mock("./PanicoAutoRefresh", () => ({ default: () => null }));

import PanicoPage from "./page";

describe("/panico", () => {
  it("I-211 el gestor sin alertas activas ve 'El barrio está tranquilo.' en text-green-800", async () => {
    const html = renderToStaticMarkup(await PanicoPage());

    const m = html.match(
      /<p class="([^"]*)">\s*El barrio está tranquilo\.\s*<\/p>/,
    );
    expect(m).not.toBeNull();
    expect(m![1].split(" ")).toContain("text-green-800");
  });
});
