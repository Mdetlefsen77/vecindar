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
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/api/guard", () => ({ getUserId: vi.fn(() => "1") }));
vi.mock("@/lib/vistas", () => ({ marcarSeccionVista: vi.fn() }));
vi.mock("./IncidentesFiltros", () => ({ default: () => null }));
vi.mock("./IncidentesMapaLazy", () => ({ default: () => null }));

const incidente = vi.hoisted(() => (id: string) => ({
  id,
  tipo: "ROBO",
  estado: "ACTIVO",
  prioridad: "CRITICO",
  descripcion: "Descripción " + id,
  latitud: null,
  longitud: null,
  fechaHora: new Date(),
  lote: null,
  reportadoPor: { nombre: "Ana", apellido: "Pérez", lote: null },
}));

vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    usuario: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ verificado: true, pruebaHasta: null }),
    },
    configSLA: { findMany: vi.fn().mockResolvedValue([]) },
    incidente: {
      findMany: vi.fn().mockResolvedValue([incidente("a"), incidente("b")]),
    },
  },
}));

import IncidentesPage from "./page";

describe("/incidentes", () => {
  it("I-222 el conteo '2 incidentes en los últimos … días' tiene text-sm text-gray-700", async () => {
    const html = renderToStaticMarkup(
      await IncidentesPage({ searchParams: Promise.resolve({}) }),
    );

    const m = html.match(
      /<p class="([^"]*)">2(?:<!-- -->)? incidentes(?:<!-- -->)? en los\s*(?:<!-- -->)?\s*últimos/,
    );
    expect(m).not.toBeNull();
    const clases = m![1].split(" ");
    expect(clases).toContain("text-sm");
    expect(clases).toContain("text-gray-700");
  });
});
