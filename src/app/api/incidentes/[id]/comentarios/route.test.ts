import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/actividad", () => ({ registrarActividad: vi.fn() }));
vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    usuario: { findUnique: vi.fn() },
    incidente: { findUnique: vi.fn() },
    comentarioIncidente: { create: vi.fn() },
  },
}));

import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma/client";
import { POST } from "@/app/api/incidentes/[id]/comentarios/route";

function pedido(body: unknown) {
  return new NextRequest("http://localhost/api/incidentes/7/comentarios", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

const params = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({
    user: { id: "42", name: "Ana", email: "ana@x.com", role: "VECINO" },
  } as never);
  vi.mocked(prisma.usuario.findUnique).mockResolvedValue({
    verificado: true,
    pruebaHasta: null,
  } as never);
  vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
    id: 7,
    visibleVecinos: true,
  } as never);
});

describe("POST /api/incidentes/[id]/comentarios", () => {
  it("I-297 un VECINO comenta el incidente 7 visible, el texto se recorta y responde 201 con el comentario y su autor", async () => {
    const guardado = {
      id: 1,
      texto: "Vi una moto azul",
      usuario: { id: 42, nombre: "Ana", apellido: "Paz", rol: "VECINO" },
    };
    vi.mocked(prisma.comentarioIncidente.create).mockResolvedValue(
      guardado as never,
    );

    const res = await POST(
      pedido({ texto: "  Vi una moto azul  " }),
      params("7"),
    );

    expect(res.status).toBe(201);
    expect(prisma.comentarioIncidente.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { incidenteId: 7, usuarioId: 42, texto: "Vi una moto azul" },
      }),
    );
    const json = await res.json();
    expect(json.texto).toBe("Vi una moto azul");
    expect(json.usuario).toMatchObject({
      nombre: "Ana",
      apellido: "Paz",
      rol: "VECINO",
    });
  });

  it.each([[""], ["   "]])(
    "I-298 el texto %j responde 400 con el mensaje de vacío y no guarda",
    async (texto) => {
      const res = await POST(pedido({ texto }), params("7"));

      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe(
        "El comentario no puede estar vacío.",
      );
      expect(prisma.comentarioIncidente.create).not.toHaveBeenCalled();
    },
  );
});
