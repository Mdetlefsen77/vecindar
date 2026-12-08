import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { requireSession, getUserId, parseId } from "@/lib/api/guard";
import { respuestaValidacion } from "@/lib/api/validation";
import { crearComentarioIncidenteSchema } from "@/lib/validation/incidentes";
import { nombreCompleto } from "@/lib/usuarios";
import { enviarPushUsuario } from "@/lib/push/enviarPush";

// ── POST /api/incidentes/[id]/comentarios ────────────────────────────────────
// Body: { texto }
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = await requireSession();
  if (guard.response) return guard.response;
  const { session } = guard;

  const { id } = await params;
  const numId = parseId(id);
  if (numId === null) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const incidente = await prisma.incidente.findUnique({
    where: { id: numId },
    select: {
      id: true,
      visibleVecinos: true,
      reportadoPorId: true,
      reportadoPor: { select: { rol: true } },
    },
  });
  if (!incidente) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }
  if (session.user.role === "VECINO" && !incidente.visibleVecinos) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const parsed = crearComentarioIncidenteSchema.safeParse(
    await req.json().catch(() => ({})),
  );
  if (!parsed.success) return respuestaValidacion(parsed.error);

  const comentario = await prisma.comentarioIncidente.create({
    data: {
      incidenteId: numId,
      usuarioId: getUserId(session),
      texto: parsed.data.texto,
    },
    include: {
      usuario: {
        select: { id: true, nombre: true, apellido: true, rol: true },
      },
    },
  });

  if (
    incidente.reportadoPorId !== getUserId(session) &&
    (incidente.visibleVecinos || incidente.reportadoPor.rol !== "VECINO")
  ) {
    void enviarPushUsuario(incidente.reportadoPorId, {
      title: "💬 Nuevo comentario en tu incidente",
      body: `${nombreCompleto(comentario.usuario)}: ${parsed.data.texto.slice(0, 120)}`,
      url: `/incidentes/${numId}`,
      tag: `incidente-${numId}`,
    }).catch((error) => {
      console.error("No se pudo enviar el push del comentario", error);
    });
  }

  return NextResponse.json(comentario, { status: 201 });
}
