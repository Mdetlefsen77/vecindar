import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { estadoPrueba } from "@/lib/prueba";
import { tokenDeSesion } from "@/lib/tokenDeSesion";

// Proxy (antes "middleware"): primera barrera de auth, corre antes de
// renderizar. Verifica la firma del JWT de sesión y que la cuenta siga aprobada
// y con la prueba sin vencer — la verificación de rol y los datos finos siguen en
// cada layout / route handler del servidor.
const RUTAS_PROTEGIDAS = [
  "/inicio",
  "/mapa",
  "/incidentes",
  "/panico",
  "/requerimientos",
  "/mascotas",
  "/seguridad",
  "/partes",
  "/oficios",
  "/avisos",
  "/mas",
  "/admin",
  "/clima",
  "/reportes",
  "/mi-suscripcion",
];

export async function proxy(request: NextRequest) {
  const token = await tokenDeSesion(request);

  // Las variantes `.segments/…` de una página se cortan como la página.
  const pathname = request.nextUrl.pathname.replace(/\.segments\/.*/, "");

  const esRutaProtegida = RUTAS_PROTEGIDAS.some(
    (route) => pathname === route || pathname.startsWith(route + "/"),
  );

  if (esRutaProtegida && !token) {
    const url = new URL("/login", request.url);
    url.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(url);
  }

  // Cuenta desaprobada o vencida = sin acceso en el momento; se lee de la base, no del JWT.
  if (esRutaProtegida && token) {
    let cuenta;
    try {
      cuenta = await prisma.usuario.findUnique({
        where: { id: Number(token.id) },
        select: { verificado: true, pruebaHasta: true },
      });
    } catch (error) {
      // Si la base falla, deja pasar: el proxy no suma un punto de falla nuevo.
      console.error("Proxy: no se pudo revisar la cuenta:", error);
    }
    if (cuenta?.verificado === false) {
      return NextResponse.redirect(new URL("/cuenta-no-aprobada", request.url));
    }
    if (estadoPrueba(cuenta?.pruebaHasta) === "vencida") {
      return NextResponse.redirect(new URL("/prueba-finalizada", request.url));
    }
  }

  // Ya logueado: no tiene sentido mostrar el login.
  if (pathname === "/login" && token) {
    return NextResponse.redirect(new URL("/inicio", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/inicio/:path*",
    "/mapa/:path*",
    "/incidentes/:path*",
    "/panico/:path*",
    "/requerimientos/:path*",
    "/mascotas/:path*",
    "/seguridad/:path*",
    "/partes/:path*",
    "/oficios/:path*",
    "/avisos/:path*",
    "/mas/:path*",
    "/admin/:path*",
    "/clima/:path*",
    "/reportes/:path*",
    "/mi-suscripcion/:path*",
    "/login",
  ],
};
