import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));
vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    usuario: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ verificado: true, pruebaHasta: null }),
    },
    incidente: { findUnique: vi.fn() },
    configSLA: { findMany: vi.fn() },
  },
}));
vi.mock("@/lib/notificaciones-externas/compartir", () => ({
  obtenerCompartido: vi.fn(),
}));
vi.mock("./ComentarioForm", () => ({ default: () => null }));

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma/client";
import { obtenerCompartido } from "@/lib/notificaciones-externas/compartir";
import DetalleIncidentePage from "@/app/(dashboard)/incidentes/[id]/page";
import ComentarioForm from "./ComentarioForm";

type Nodo = {
  type?: unknown;
  props?: { children?: unknown; [k: string]: unknown };
};

function buscar(nodo: unknown, tipo: unknown): Nodo | null {
  if (Array.isArray(nodo)) {
    for (const hijo of nodo) {
      const r = buscar(hijo, tipo);
      if (r) return r;
    }
    return null;
  }
  if (!nodo || typeof nodo !== "object") return null;
  const n = nodo as Nodo;
  if (n.type === tipo) return n;
  return buscar(n.props?.children, tipo);
}

describe("/incidentes/[id] · id del formulario de comentar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: { id: "u1", role: "ADMIN" },
    } as never);
    vi.mocked(prisma.configSLA.findMany).mockResolvedValue([] as never);
    vi.mocked(obtenerCompartido).mockResolvedValue(null);
  });

  it("I-316 (b) el detalle del incidente 12 le pasa incidenteId 12 al formulario", async () => {
    vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
      id: 12,
      tipo: "ROBO",
      estado: "RESUELTO",
      prioridad: "CRITICO",
      descripcion: "Se llevaron una bici",
      ubicacionText: null,
      latitud: null,
      longitud: null,
      imagenes: [],
      visibleVecinos: true,
      fechaHora: new Date("2026-11-01T12:00:00Z"),
      reportadoPor: { nombre: "Ana", apellido: "Paz", lote: null },
      lote: null,
      comentarios: [],
    } as never);

    const arbol = await DetalleIncidentePage({
      params: Promise.resolve({ id: "12" }),
    });

    const form = buscar(arbol, ComentarioForm);
    expect(form?.props?.incidenteId).toBe(12);
  });
});
