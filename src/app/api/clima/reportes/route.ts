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

  const ultimas24h = await prisma.reporteClima.count({
    where: {
      autorId,
      createdAt: { gt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    },
  });
  if (ultimas24h >= 5) {
    return NextResponse.json(
      { error: "Podés reportar el clima hasta 5 veces por día." },
      { status: 429 },
    );
  }

  const reporte = await prisma.reporteClima.create({
    data: { ...parsed.data, autorId },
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
