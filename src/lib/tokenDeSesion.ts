import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

/**
 * El contenido de la cookie de sesión firmada, o `null`. No toca la base.
 * La usan el proxy y el límite de pedidos: tienen que leer la misma cookie.
 */
export function tokenDeSesion(request: NextRequest) {
  const urlEntorno = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL;
  return getToken({
    req: request,
    // Auth.js emite la cookie con prefijo __Secure- cuando el protocolo es https;
    // si hay AUTH_URL (o NEXTAUTH_URL), manda su protocolo y no el de la petición.
    secureCookie: urlEntorno
      ? urlEntorno.startsWith("https:")
      : (request.headers.get("x-forwarded-proto") ??
          request.nextUrl.protocol.replace(":", "")) === "https",
    // Mismo secreto que usa NextAuth para firmar (AUTH_SECRET tiene prioridad
    // sobre NEXTAUTH_SECRET en Auth.js v5).
    secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  });
}
