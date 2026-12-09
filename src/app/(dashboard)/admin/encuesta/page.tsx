import { auth } from "@/lib/auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma/client";
import { esGestor, GESTORES_ENCUESTA } from "@/lib/permisos";
import {
  etiquetaRonda,
  OPCIONES_SE_LEE,
  PREGUNTAS_ENCUESTA,
  rondaActual,
  resultadosRonda,
  type RespuestaRonda,
} from "@/lib/encuesta";

export const metadata = { title: "Encuesta — resultados" };

const plural = (n: number, palabra: string) =>
  n === 1 ? palabra : palabra.endsWith("r") ? `${palabra}es` : `${palabra}s`;

const conSigno = (nps: string) =>
  nps.startsWith("-") ? `\u2212${nps.slice(1)}` : nps === "0" ? nps : `+${nps}`;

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
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-8">
      <div>
        <Link href="/admin" className="text-base text-gray-600">
          ← Admin
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-1">
          Resultados de la encuesta
        </h1>
      </div>
      {[...porRonda]
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([ronda, lista]) => {
          if (lista.length === 0) {
            return (
              <section
                key={ronda}
                className="border-2 border-gray-200 bg-white rounded-xl p-4 space-y-3"
              >
                <h2 className="text-xl font-semibold text-gray-800">
                  {etiquetaRonda(ronda)}
                </h2>
                <p className="bg-gray-50 rounded-xl p-6 text-center text-gray-600 text-base">
                  Todavía no hay respuestas en esta ronda
                </p>
              </section>
            );
          }
          const r = resultadosRonda(lista);
          const [si, mom, no] = OPCIONES_SE_LEE;
          return (
            <section
              key={ronda}
              className="border-2 border-gray-200 bg-white rounded-xl p-4 space-y-4"
            >
              <h2 className="text-xl font-semibold text-gray-800">
                {etiquetaRonda(ronda)}
              </h2>
              <p className="text-base text-gray-600 font-medium">
                {r.total} {plural(r.total, "respuesta")}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="border-2 border-gray-200 bg-gray-50 rounded-xl p-4 flex flex-col gap-2">
                  <p className="text-base font-medium text-gray-600">
                    Facilidad
                  </p>
                  <p className="text-3xl font-bold text-gray-900">
                    {r.facilidad} de 5
                  </p>
                </div>
                <div className="border-2 border-gray-200 bg-gray-50 rounded-xl p-4 flex flex-col gap-2">
                  <p className="text-base font-medium text-gray-600">
                    Se lee bien
                  </p>
                  <p className="text-3xl font-bold text-gray-900">
                    {r.seLeePct}
                  </p>
                  <p className="text-base text-gray-600">
                    {si[1]} {r.seLee.si} · {mom[1]} {r.seLee.masOMenos} ·{" "}
                    {no[1]} {r.seLee.no}
                  </p>
                </div>
                <div className="border-2 border-gray-200 bg-gray-50 rounded-xl p-4 flex flex-col gap-2">
                  <p className="text-base font-medium text-gray-600">NPS</p>
                  <p className="text-3xl font-bold text-gray-900">
                    {conSigno(r.nps)}
                  </p>
                  <p className="text-base text-gray-600">
                    {r.promotores} {plural(r.promotores, "promotor")} ·{" "}
                    {r.pasivos} {plural(r.pasivos, "pasivo")} · {r.detractores}{" "}
                    {plural(r.detractores, "detractor")}
                  </p>
                  <p className="text-base text-gray-600">
                    {
                      "Promotores 9-10 · pasivos 7-8 · detractores 0-6. Va de \u2212100 a 100."
                    }
                  </p>
                </div>
              </div>
              <h3 className="font-semibold text-gray-800 text-lg">
                {PREGUNTAS_ENCUESTA.gusta}
              </h3>
              {r.gusta.length === 0 ? (
                <p className="text-base text-gray-600">
                  Nadie escribió en esta pregunta
                </p>
              ) : (
                <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 overflow-hidden">
                  {r.gusta.map((t, i) => (
                    <li
                      key={i}
                      className="p-3 bg-white text-base text-gray-900 break-words"
                    >
                      {t}
                    </li>
                  ))}
                </ul>
              )}
              <h3 className="font-semibold text-gray-800 text-lg">
                {PREGUNTAS_ENCUESTA.cambiaria}
              </h3>
              {r.cambiaria.length === 0 ? (
                <p className="text-base text-gray-600">
                  Nadie escribió en esta pregunta
                </p>
              ) : (
                <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 overflow-hidden">
                  {r.cambiaria.map((t, i) => (
                    <li
                      key={i}
                      className="p-3 bg-white text-base text-gray-900 break-words"
                    >
                      {t}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
    </div>
  );
}
