import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma/client";
import { esGestor, GESTORES_ENCUESTA } from "@/lib/permisos";
import {
  OPCIONES_SE_LEE,
  PREGUNTAS_ENCUESTA,
  rondaActual,
  resultadosRonda,
  type RespuestaRonda,
} from "@/lib/encuesta";

export const metadata = { title: "Encuesta — resultados" };

const plural = (n: number, palabra: string) =>
  n === 1 ? palabra : palabra.endsWith("r") ? `${palabra}es` : `${palabra}s`;

export default async function AdminEncuestaPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!esGestor(session.user.role, GESTORES_ENCUESTA)) redirect("/");

  const respuestas = await prisma.respuestaEncuesta.findMany({
    select: {
      ronda: true,
      facilidad: true,
      seLee: true,
      nps: true,
      gusta: true,
      cambiaria: true,
    },
  });

  const porRonda = new Map<string, RespuestaRonda[]>([[rondaActual(), []]]);
  for (const { ronda, ...r } of respuestas) {
    porRonda.set(ronda, [...(porRonda.get(ronda) ?? []), r]);
  }

  return (
    <div>
      <h1>Resultados de la encuesta</h1>
      {[...porRonda]
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([ronda, lista]) => {
          if (lista.length === 0) {
            return (
              <section key={ronda}>
                <h2>{ronda}</h2>
                <p>Todavía no hay respuestas en esta ronda</p>
              </section>
            );
          }
          const r = resultadosRonda(lista);
          const [si, mom, no] = OPCIONES_SE_LEE;
          return (
            <section key={ronda}>
              <h2>{ronda}</h2>
              <p>
                {r.total} {plural(r.total, "respuesta")}
              </p>
              <p>Facilidad: {r.facilidad}</p>
              <p>
                Se lee bien: {r.seLeePct} · {si[1]} {r.seLee.si} · {mom[1]}{" "}
                {r.seLee.masOMenos} · {no[1]} {r.seLee.no}
              </p>
              <p>
                NPS: <strong>{r.nps}</strong>
              </p>
              <p>
                {r.promotores} {plural(r.promotores, "promotor")} · {r.pasivos}{" "}
                {plural(r.pasivos, "pasivo")} · {r.detractores}{" "}
                {plural(r.detractores, "detractor")}
              </p>
              <h3>{PREGUNTAS_ENCUESTA.gusta}</h3>
              <ul>
                {r.gusta.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
              <h3>{PREGUNTAS_ENCUESTA.cambiaria}</h3>
              <ul>
                {r.cambiaria.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </section>
          );
        })}
    </div>
  );
}
