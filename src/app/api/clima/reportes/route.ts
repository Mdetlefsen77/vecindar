import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { requireSession, getUserId } from "@/lib/api/guard";
import { respuestaValidacion } from "@/lib/api/validation";
import { reporteClimaSchema } from "@/lib/validation/clima";

const ESPACIO_LOCK_CLIMA = 38;

// POST /api/clima/reportes — un vecino reporta el clima con un punto en el mapa.
export async function POST(req: NextRequest) {
  const guard = await requireSession();
  if (guard.response) return guard.response;
  const autorId = getUserId(guard.session);

  const parsed = reporteClimaSchema.safeParse(
    await req.json().catch(() => ({})),
  );
  if (!parsed.success) return respuestaValidacion(parsed.error);

  // El tope no es un constraint de la base: 5 POST simultáneos pasarían todos
  // el `count`. Un advisory lock por autor serializa el count + create y se
  // libera solo al terminar la transacción. Forma de dos claves (int, int) con
  // un espacio propio para clima, para no cruzarse con el lock por `loteId`
  // de `usuarios/route.ts` (forma de una clave).
  const resultado = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ESPACIO_LOCK_CLIMA}, ${autorId})`;

    const ultimas24h = await tx.reporteClima.count({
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

    return tx.reporteClima.create({
      data: { ...parsed.data, autorId },
    });
  });
  if (resultado instanceof NextResponse) return resultado;
  const reporte = resultado;

  return NextResponse.json(
    {
      id: reporte.id,
      tipo: reporte.tipo,
      detalle: reporte.detalle,
      imagenes: reporte.imagenes,
      latitud: reporte.latitud,
      longitud: reporte.longitud,
      createdAt: reporte.createdAt,
    },
    { status: 201 },
  );
}
