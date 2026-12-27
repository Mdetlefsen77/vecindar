import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

/**
 * El contenido de la cookie de sesión firmada, o `null`. No toca la base.
 * La usan el proxy y el límite de pedidos: tienen que leer la misma cookie.
 */
export function tokenDeSesion(request: NextRequest) {
  const urlEntorno = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL;
  // La dirección se arma como en la librería (`createActionURL`), así que valen
  // las mismas formas de escribir `https`. La librería lanza con un valor que no
  // se entiende (`https,http`); acá cuenta como `http`.
  const protocolo =
    request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol;
  const direccion = urlEntorno || `${protocolo.replace(/:$/, "")}://localhost`;
  return getToken({
    req: request,
    // Auth.js emite la cookie con prefijo __Secure- cuando el protocolo es https;
    // si hay AUTH_URL (o NEXTAUTH_URL), manda su protocolo y no el de la petición.
    secureCookie:
      URL.canParse(direccion) && new URL(direccion).protocol === "https:",
    // Mismo secreto que usa NextAuth para firmar (AUTH_SECRET tiene prioridad
    // sobre NEXTAUTH_SECRET en Auth.js v5).
    secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  });
}
