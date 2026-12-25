import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

const TOPE_PEDIDOS_A_LA_VEZ = 5;
const enCurso = new Map<number, number>();

/**
 * Atiende el pedido salvo que la cuenta de la cookie ya tenga el tope en curso:
 * ahí responde `429`. Va antes de `requireSession` y no toca la base: cuida las
 * conexiones del pool.
 */
export async function conTopeDePedidos(
  req: NextRequest,
  atender: () => Promise<NextResponse>,
): Promise<NextResponse> {
  // La cookie de `https` lleva el prefijo __Secure-. Igual que en `src/proxy.ts`,
  // si hay AUTH_URL (o NEXTAUTH_URL) manda su protocolo y no el del pedido.
  const origen =
    process.env.AUTH_URL ??
    process.env.NEXTAUTH_URL ??
    req.headers.get("x-forwarded-proto") ??
    req.nextUrl.protocol;
  const token = await getToken({
    req,
    secureCookie: origen.startsWith("https"),
    secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  });
  if (!token) return atender();

  const usuarioId = Number(token.id);
  const pedidos = enCurso.get(usuarioId) ?? 0;
  if (pedidos >= TOPE_PEDIDOS_A_LA_VEZ) {
    return NextResponse.json(
      {
        error: "Hay demasiados pedidos a la vez. Probá de nuevo en un momento.",
      },
      { status: 429 },
    );
  }
  enCurso.set(usuarioId, pedidos + 1);
  try {
    return await atender();
  } finally {
    enCurso.set(usuarioId, enCurso.get(usuarioId)! - 1);
  }
}
