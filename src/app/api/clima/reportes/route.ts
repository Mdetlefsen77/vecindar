import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { requireSession, getUserId } from "@/lib/api/guard";
import { respuestaValidacion } from "@/lib/api/validation";
import { reporteClimaSchema } from "@/lib/validation/clima";

// POST /api/clima/reportes — un vecino reporta el clima con un punto en el mapa.
export async function POST(req: NextRequest) {
  const guard = await requireSession();
  if (guard.response) return guard.response;
  const autorId = getUserId(guard.session);

  const parsed = reporteClimaSchema.safeParse(
    await req.json().catch(() => ({})),
  );
  if (!parsed.success) return respuestaValidacion(parsed.error);

  const reporte = await prisma.reporteClima.create({
    data: { ...parsed.data, autorId, foto: null },
  });

  return NextResponse.json(
    {
      id: reporte.id,
      tipo: reporte.tipo,
      detalle: reporte.detalle,
      foto: reporte.foto,
      latitud: reporte.latitud,
      longitud: reporte.longitud,
      createdAt: reporte.createdAt,
    },
    { status: 201 },
  );
}
