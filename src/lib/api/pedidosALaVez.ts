import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

const TOPE_PEDIDOS_A_LA_VEZ = 5;
const enCurso = new Map<number, number>();

/**
 * `429` si la cuenta de la cookie ya tiene el tope de pedidos en curso. Va antes
 * de `requireSession` y no toca la base: cuida las conexiones del pool.
 */
export async function cortarSiHayDemasiados(
  req: NextRequest,
): Promise<NextResponse | null> {
  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  });
  if (!token) return null;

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
  return null;
}
