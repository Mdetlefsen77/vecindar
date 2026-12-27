import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { requireSession, getUserId } from "@/lib/api/guard";
import { respuestaValidacion } from "@/lib/api/validation";
import { conTopeDePedidos } from "@/lib/api/pedidosALaVez";
import { reporteClimaSchema } from "@/lib/validation/clima";
import { pushDeReporte } from "@/lib/clima";
import { enviarPushBroadcast } from "@/lib/push/enviarPush";

const ESPACIO_LOCK_CLIMA = 38;
const ESPACIO_LOCK_PUSH_CLIMA = 40;

// POST /api/clima/reportes — un vecino reporta el clima con un punto en el mapa.
export async function POST(req: NextRequest) {
  return conTopeDePedidos(req, () => reportarClima(req));
}

async function reportarClima(req: NextRequest) {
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

    // Lock común a todo el barrio (clave 0): sin él, dos vecinos a la vez no
    // ven el push del otro y salen dos.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ESPACIO_LOCK_PUSH_CLIMA}, 0)`;

    const pushReciente = await tx.reporteClima.findFirst({
      where: {
        tipo: parsed.data.tipo,
        avisado: true,
        createdAt: { gt: new Date(Date.now() - 30 * 60 * 1000) },
      },
    });

    return tx.reporteClima.create({
      data: { ...parsed.data, autorId, avisado: !pushReciente },
    });
  });
  if (resultado instanceof NextResponse) return resultado;
  const reporte = resultado;

  if (reporte.avisado) {
    after(async () => {
      try {
        await enviarPushBroadcast(pushDeReporte(reporte), autorId);
      } catch (err) {
        console.error("Error enviando el push del clima:", err);
      }
    });
  }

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
