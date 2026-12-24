import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { auth, count, findMany } = vi.hoisted(() => ({
  auth: vi.fn(),
  count: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    usuario: {
      count,
      findMany,
      findUnique: vi
        .fn()
        .mockResolvedValue({ verificado: true, pruebaHasta: null }),
    },
    incidente: { count },
    requerimiento: { count },
    alertaPanico: { count },
    lote: { count },
  },
}));

import AdminPage from "./page";

describe("/admin", () => {
  beforeEach(() => {
    auth.mockResolvedValue({ user: { id: "1", role: "ADMIN" } });
    count.mockResolvedValue(0);
    findMany.mockResolvedValue([]);
  });
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("I-190 · el panel tiene un acceso a /admin/encuesta", async () => {
    const salida = renderToStaticMarkup(await AdminPage());
    expect(salida).toContain('href="/admin/encuesta"');
  });
});
