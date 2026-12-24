import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getUserId } from "@/lib/api/guard";
import { prisma } from "@/lib/prisma/client";
import { estadoPrueba } from "@/lib/prueba";

/**
 * Corte de las páginas del dashboard: sin sesión, con la cuenta desaprobada o
 * con la prueba vencida redirige. Se lee de la base y no del JWT.
 */
export async function exigirCuenta() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const cuenta = await prisma.usuario.findUnique({
    where: { id: getUserId(session) },
    select: { verificado: true, pruebaHasta: true },
  });
  if (cuenta?.verificado === false) redirect("/cuenta-no-aprobada");
  if (estadoPrueba(cuenta?.pruebaHasta) === "vencida") {
    redirect("/prueba-finalizada");
  }

  return session;
}
