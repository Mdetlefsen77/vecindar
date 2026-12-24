import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { requireSession, getUserId } from "@/lib/api/guard";
import { conTopeDePedidos } from "@/lib/api/pedidosALaVez";
import {
  suscripcionPushSchema,
  eliminarSuscripcionPushSchema,
  esServicioPushConocido,
} from "@/lib/validation/push";

const TOPE_DISPOSITIVOS = 5;
const ESPACIO_LOCK_DISPOSITIVOS = 51;

// POST /api/push/subscribe — registra o actualiza la suscripción del dispositivo
export async function POST(req: NextRequest) {
  return conTopeDePedidos(req, () => registrarDispositivo(req));
}

async function registrarDispositivo(req: NextRequest) {
  const guard = await requireSession();
  if (guard.response) return guard.response;
  const { session } = guard;

  const body = await req.json().catch(() => null);
  const parsed = suscripcionPushSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos de suscripción inválidos." },
      { status: 400 },
    );
  }

  const { endpoint, keys } = parsed.data;
  if (!esServicioPushConocido(endpoint)) {
    return NextResponse.json(
      {
        error:
          "Este navegador no es compatible con las notificaciones de la app. Probá con otro, como Chrome, o avisale al administrador.",
      },
      { status: 400 },
    );
  }

  const usuarioId = getUserId(session);

  await prisma.$transaction(async (tx) => {
    // De a un registro por cuenta: dos a la vez no ven el alta del otro y
    // dejan un dispositivo de más
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ESPACIO_LOCK_DISPOSITIVOS}, ${usuarioId})`;

    // Upsert por endpoint — si ya existe, actualiza; si no, crea
    await tx.pushSubscription.upsert({
      where: { endpoint },
      update: {
        p256dh: keys.p256dh,
        auth: keys.auth,
        usuarioId,
        ultimoUso: new Date(),
      },
      create: {
        usuarioId,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
      },
    });

    // Pasado el tope salen los que hace más no abren la app, nunca este
    const sobran = await tx.pushSubscription.findMany({
      where: { usuarioId, endpoint: { not: endpoint } },
      orderBy: [{ ultimoUso: "desc" }, { id: "desc" }],
      skip: TOPE_DISPOSITIVOS - 1,
      select: { id: true },
    });
    await tx.pushSubscription.deleteMany({
      // Con la cuenta otra vez: el elegido pudo pasar a otra mientras tanto
      where: { id: { in: sobran.map((s) => s.id) }, usuarioId },
    });
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}

// DELETE /api/push/subscribe — elimina la suscripción del dispositivo actual
export async function DELETE(req: NextRequest) {
  const guard = await requireSession();
  if (guard.response) return guard.response;
  const { session } = guard;

  const body = await req.json().catch(() => null);
  const parsed = eliminarSuscripcionPushSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Endpoint requerido." }, { status: 400 });
  }

  await prisma.pushSubscription.deleteMany({
    where: {
      endpoint: parsed.data.endpoint,
      usuarioId: getUserId(session),
    },
  });

  return NextResponse.json({ ok: true });
}
