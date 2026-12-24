import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getUserId } from "@/lib/api/guard";
import { prisma } from "@/lib/prisma/client";
import { estadoPrueba } from "@/lib/prueba";

// `cache` de React: dentro de un mismo pedido, el layout y la página comparten
// la lectura de la sesión y la de la cuenta.
const leerSesion = cache(() => auth());

export const leerCuenta = cache((id: number) =>
  prisma.usuario.findUnique({
    where: { id },
    select: { verificado: true, pruebaHasta: true },
  }),
);

/**
 * Corte de las páginas del dashboard: sin sesión, con la cuenta desaprobada o
 * con la prueba vencida redirige. Se lee de la base y no del JWT.
 */
export async function exigirCuenta() {
  const session = await leerSesion();
  if (!session?.user) redirect("/login");

  const cuenta = await leerCuenta(getUserId(session));
  if (cuenta?.verificado === false) redirect("/cuenta-no-aprobada");
  if (estadoPrueba(cuenta?.pruebaHasta) === "vencida") {
    redirect("/prueba-finalizada");
  }

  return session;
}
