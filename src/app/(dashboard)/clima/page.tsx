import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { Suspense } from "react";
import { AlertaSmn } from "@/components/clima/AlertaSmn";
import { AvisoClimaFuerte } from "@/components/clima/AvisoClimaFuerte";
import MapaReportes from "@/components/clima/MapaReportes";
import CompartirEnGrupo from "@/components/notificaciones-externas/CompartirEnGrupo";
import { prisma } from "@/lib/prisma/client";
import { getUserId } from "@/lib/api/guard";
import { nombreCorto } from "@/lib/oficios";
import { tiempoRelativo } from "@/lib/fechas";
import { BARRIO_CENTER } from "@/lib/barrio/constantes";
import {
  COLOR_CLIMA,
  categoriaDelUv,
  climaFuerte,
  direccionDelViento,
  estadoDelCielo,
  fondoDelCielo,
  lluviaCaida,
  esHoraDeOpenMeteo,
  nombreDelDia,
  TIPO_REPORTE_CLIMA,
} from "@/lib/clima";

export default async function ClimaPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [lat, lng] = BARRIO_CENTER;
  const base = process.env.OPEN_METEO_URL ?? "https://api.open-meteo.com";
  const clave = process.env.OPEN_METEO_API_KEY;
  const apikey = clave ? `&apikey=${clave}` : "";
  const cartel = (
    <Suspense fallback={null}>
      <AlertaSmn />
    </Suspense>
  );
  const error = (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      {cartel}
      <div className="rounded-2xl bg-white border border-gray-200 shadow-sm px-4 py-4 space-y-2">
        <p className="text-lg font-semibold text-gray-900">
          No pudimos traer el pronóstico, probá más tarde
        </p>
        <Link
          href="/inicio"
          className={`inline-block text-base font-semibold ${COLOR_CLIMA.enlace} underline underline-offset-4`}
        >
          Volver al inicio
        </Link>
      </div>
    </div>
  );
  let res: Response;
  let data;
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 3000);
  try {
    res = await fetch(
      `${base}/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code&hourly=precipitation&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,uv_index_max,sunrise,sunset&forecast_days=7&timezone=America/Argentina/Cordoba${apikey}`,
      { next: { revalidate: 1800 }, signal: controller.signal },
    );
    if (!res.ok) return error;
    data = await res.json();
  } catch {
    return error;
  }
  const d = data?.daily;
  if (!d || !d.time || d.time.length < 7) return error;

  // Server Component: se renderiza una sola vez en el servidor, así que este
  // "ahora" es determinista para la request (react-hooks/purity apunta a cliente).
  // eslint-disable-next-line react-hooks/purity
  const ahora = Date.now();
  const reportes = await prisma.reporteClima.findMany({
    where: { createdAt: { gt: new Date(ahora - 24 * 3_600_000) } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      autorId: true,
      tipo: true,
      detalle: true,
      imagenes: true,
      latitud: true,
      longitud: true,
      createdAt: true,
      autor: { select: { nombre: true, apellido: true } },
    },
  });
  const usuarioId = getUserId(session);

  const c = data.current;
  const estadoAhora = estadoDelCielo(c?.weather_code);
  const aviso = climaFuerte(d);
  const hayAhora =
    estadoAhora ||
    [
      c?.temperature_2m,
      c?.apparent_temperature,
      c?.relative_humidity_2m,
      c?.wind_speed_10m,
      c?.wind_gusts_10m,
    ].some((v) => Number.isFinite(v));

  const lluvia = (() => {
    const h = data.hourly;
    if (
      !Array.isArray(h?.time) ||
      !Array.isArray(h?.precipitation) ||
      !esHoraDeOpenMeteo(c?.time)
    )
      return false;
    const total = lluviaCaida(h, c.time);
    if (total === null) return false;
    const mm = Math.round(total * 10) / 10;
    return mm === 0 ? "No llovió" : `${String(mm).replace(".", ",")} mm`;
  })();
  const hora = (v: unknown) => (esHoraDeOpenMeteo(v) ? v.slice(11) : false);

  const uv = categoriaDelUv(d.uv_index_max?.[0] ?? null);

  const pares = (
    [
      [
        "Máxima",
        Number.isFinite(d.temperature_2m_max?.[0]) &&
          `${Math.round(d.temperature_2m_max?.[0])}°C`,
      ],
      [
        "Mínima",
        Number.isFinite(d.temperature_2m_min?.[0]) &&
          `${Math.round(d.temperature_2m_min?.[0])}°C`,
      ],
      ["Lluvia caída", lluvia],
      ["UV", uv !== null && `${uv.valor} · ${uv.categoria}`],
      ["Sale el sol", hora(d.sunrise?.[0])],
      ["Se pone el sol", hora(d.sunset?.[0])],
    ] as [string, string | false][]
  ).filter(([, valor]) => valor !== false);

  const dias = [1, 2, 3, 4, 5, 6].map((i) => {
    const estado = estadoDelCielo(d.weather_code?.[i]);
    const max = d.temperature_2m_max?.[i];
    const min = d.temperature_2m_min?.[i];
    const lluvia = d.precipitation_probability_max?.[i];
    const suma = d.precipitation_sum?.[i];
    const mm = Math.round(suma * 10) / 10;
    const viento = d.wind_speed_10m_max?.[i];
    const rafagas = d.wind_gusts_10m_max?.[i];
    const mmTexto = !Number.isFinite(suma)
      ? undefined
      : mm === 0
        ? "Sin lluvia"
        : `${String(mm).replace(".", ",")} mm`;
    const textoLluvia = [
      Number.isFinite(lluvia) && `Lluvia ${lluvia}%`,
      !Number.isFinite(lluvia) && mmTexto && mmTexto !== "Sin lluvia"
        ? `Lluvia ${mmTexto}`
        : mmTexto,
    ]
      .filter(Boolean)
      .join(" · ");
    return {
      nombre: i === 1 ? "Mañana" : nombreDelDia(d.time[i]),
      estado,
      max: Number.isFinite(max) ? Math.round(max) : undefined,
      min: Number.isFinite(min) ? Math.round(min) : undefined,
      textoLluvia,
      viento: Number.isFinite(viento) ? Math.round(viento) : undefined,
      rafagas: Number.isFinite(rafagas) ? Math.round(rafagas) : undefined,
    };
  });

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      <div>
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 text-2xl ${COLOR_CLIMA.chip}`}
          >
            🌤️
          </span>
          <h1 className="text-2xl font-bold text-gray-900">Pronóstico</h1>
        </div>
      </div>
      {cartel}
      {aviso && <AvisoClimaFuerte aviso={aviso} />}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-gray-900">
            Reportes del barrio
          </h2>
          <Link
            href="/clima/reportar"
            className={`min-h-[48px] inline-flex items-center px-4 rounded-xl ${COLOR_CLIMA.chip} text-base font-semibold focus-visible:outline-none focus-visible:ring-4 ${COLOR_CLIMA.foco}`}
          >
            Reportar el clima
          </Link>
        </div>
        {reportes.length > 0 && (
          <MapaReportes
            reportes={reportes.map((r) => ({
              id: r.id,
              tipo: r.tipo,
              detalle: r.detalle,
              imagenes: r.imagenes,
              latitud: r.latitud,
              longitud: r.longitud,
              createdAt: r.createdAt,
            }))}
          />
        )}
        {reportes.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-gray-300 bg-white px-4 py-3 text-base text-gray-600">
            Nadie reportó el clima en las últimas 24 horas.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {reportes.map((r) => {
              const tipo = TIPO_REPORTE_CLIMA[r.tipo];
              const varias = r.imagenes.length > 1;
              return (
                <li
                  key={r.id}
                  id={`reporte-${r.id}`}
                  className="scroll-mt-20 rounded-2xl bg-white border border-gray-200 overflow-hidden"
                >
                  <div className="px-4 py-3 space-y-2">
                    <p className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                      <span
                        aria-hidden="true"
                        className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 text-xl ${COLOR_CLIMA.chip}`}
                      >
                        {tipo.emoji}
                      </span>
                      {tipo.label}
                    </p>
                    {r.detalle && (
                      <p className="text-base text-gray-700 whitespace-pre-line">
                        {r.detalle}
                      </p>
                    )}
                    {r.imagenes.length > 0 && (
                      <div
                        className={
                          varias
                            ? `grid gap-2 ${r.imagenes.length === 2 ? "grid-cols-2" : "grid-cols-3"}`
                            : undefined
                        }
                      >
                        {r.imagenes.map((url, i) => (
                          <a
                            key={url}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`block relative ${varias ? "aspect-square" : "aspect-[16/9]"} rounded-xl overflow-hidden border border-gray-200`}
                          >
                            <Image
                              src={url}
                              alt={
                                varias
                                  ? `Foto ${i + 1} de ${r.imagenes.length} del reporte: ${tipo.label}`
                                  : `Foto del reporte: ${tipo.label}`
                              }
                              fill
                              sizes={
                                varias
                                  ? "(max-width: 672px) 33vw, 210px"
                                  : "(max-width: 672px) 100vw, 640px"
                              }
                              className="object-cover"
                            />
                          </a>
                        ))}
                      </div>
                    )}
                    <p className="text-sm text-gray-600">
                      {r.autorId === usuarioId ? "Vos" : nombreCorto(r.autor)} ·{" "}
                      {tiempoRelativo(r.createdAt)}
                    </p>
                    <div className="pt-2 border-t border-gray-100">
                      <CompartirEnGrupo
                        tipoEvento="CLIMA"
                        entidadId={r.id}
                        imagenes={r.imagenes}
                        etiqueta="📤 Compartir en WhatsApp"
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {hayAhora && (
        <section
          className={`rounded-2xl ${fondoDelCielo(estadoAhora)} text-white px-4 py-3 shadow-md`}
        >
          <h2 className="text-lg font-semibold">Ahora</h2>
          {Number.isFinite(c.temperature_2m) && (
            <p className="text-4xl font-semibold leading-none tracking-tight tabular-nums">{`${Math.round(c.temperature_2m)}°C`}</p>
          )}
          {estadoAhora && (
            <p className="text-lg font-medium leading-snug mt-1.5">
              <span aria-hidden="true" className="mr-2">
                {estadoAhora.icono}
              </span>
              {estadoAhora.texto}
            </p>
          )}
          {Number.isFinite(c.apparent_temperature) && (
            <p className="text-base">{`Sensación ${Math.round(c.apparent_temperature)}°C`}</p>
          )}
          {Number.isFinite(c.relative_humidity_2m) && (
            <p className="text-base">{`Humedad ${c.relative_humidity_2m}%`}</p>
          )}
          {Number.isFinite(c.wind_speed_10m) && (
            <p className="text-base">{`Viento ${Math.round(c.wind_speed_10m)} km/h${
              direccionDelViento(c.wind_direction_10m ?? null)
                ? ` del ${direccionDelViento(c.wind_direction_10m ?? null)}`
                : ""
            }`}</p>
          )}
          {Number.isFinite(c.wind_gusts_10m) && (
            <p className="text-base">{`Ráfagas ${Math.round(c.wind_gusts_10m)} km/h`}</p>
          )}
        </section>
      )}
      {pares.length > 0 && (
        <section className="rounded-2xl bg-white border border-gray-200 px-4 py-3">
          <h2 className="text-lg font-semibold text-gray-900">Hoy</h2>
          <dl className="divide-y divide-gray-100">
            {pares.map(([rotulo, valor]) => (
              <div
                key={rotulo}
                className="flex justify-between items-baseline gap-3 py-1.5"
              >
                <dt className="text-base text-gray-600">{rotulo}</dt>
                <dd className="text-lg font-semibold text-gray-900">{valor}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-gray-900">Próximos días</h2>
        <ul className="space-y-2.5">
          {dias.map((dia) => (
            <li
              key={dia.nombre}
              className={`relative overflow-hidden rounded-2xl ${fondoDelCielo(dia.estado)} text-white px-4 py-3 shadow-md`}
            >
              <div className="absolute -top-10 -right-8 w-32 h-32 rounded-full bg-white/10 blur-2xl" />
              <div className="relative flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-lg font-semibold leading-snug">
                    {dia.nombre}
                  </p>
                  {dia.estado && (
                    <p className="text-base font-medium text-white/90 leading-snug">
                      {dia.estado.texto}
                    </p>
                  )}
                  <p className="text-base text-white/90 leading-snug mt-1 tabular-nums">
                    {[
                      dia.max !== undefined && `Máx ${dia.max}°C`,
                      dia.min !== undefined && `Mín ${dia.min}°C`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {dia.textoLluvia && (
                    <p className="text-base text-white/90 leading-snug tabular-nums">
                      {dia.textoLluvia}
                    </p>
                  )}
                  {(dia.viento !== undefined || dia.rafagas !== undefined) && (
                    <p className="text-base text-white/90 leading-snug tabular-nums">
                      {[
                        dia.viento !== undefined && `Viento ${dia.viento} km/h`,
                        dia.rafagas !== undefined &&
                          `Ráfagas ${dia.rafagas} km/h`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>
                {dia.estado && (
                  <span
                    aria-hidden="true"
                    className="text-4xl leading-none drop-shadow-md"
                  >
                    {dia.estado.icono}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <p className="text-xs text-gray-600">Datos: Open-Meteo</p>
    </div>
  );
}
