"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ImageUpload from "@/components/forms/ImageUpload";
import SelectorUbicacion from "@/app/(dashboard)/incidentes/nuevo/SelectorUbicacionLazy";
import { COLOR_CLIMA, TIPO_REPORTE_CLIMA } from "@/lib/clima";

type Tipo = keyof typeof TIPO_REPORTE_CLIMA;

export default function ReportarClimaPage() {
  const router = useRouter();
  const [tipo, setTipo] = useState<Tipo | null>(null);
  const [detalle, setDetalle] = useState("");
  const [imagenes, setImagenes] = useState<string[]>([]);
  const [punto, setPunto] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      const res = await fetch("/api/clima/reportes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo,
          detalle,
          imagenes,
          latitud: punto?.lat,
          longitud: punto?.lng,
        }),
      });
      if (res.ok) {
        router.push("/clima");
        return;
      }
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "No se pudo enviar el reporte.");
    } catch {
      setError("Ocurrió un error de red.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-6 space-y-5">
      <Link
        href="/clima"
        className={`inline-flex items-center min-h-[44px] -my-2 text-base font-semibold ${COLOR_CLIMA.enlace} rounded-lg focus-visible:outline-none focus-visible:ring-4 ${COLOR_CLIMA.foco}`}
      >
        ← Pronóstico
      </Link>
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 text-2xl ${COLOR_CLIMA.chip}`}
        >
          🌤️
        </span>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Reportar el clima
          </h1>
          <p className="text-base text-gray-600">
            Avisale al barrio qué está pasando y dónde.
          </p>
        </div>
      </div>
      <form
        onSubmit={enviar}
        className="space-y-5 bg-white rounded-2xl border border-gray-200 p-4 sm:p-6"
      >
        <fieldset>
          <legend className="text-sm font-semibold text-gray-700">
            ¿Qué pasa?
          </legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {(Object.keys(TIPO_REPORTE_CLIMA) as Tipo[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipo(t)}
                aria-pressed={tipo === t}
                className={`min-h-[52px] px-3 py-2 rounded-xl border-2 text-base font-semibold text-left transition-colors focus-visible:outline-none focus-visible:ring-4 ${COLOR_CLIMA.foco} ${
                  tipo === t
                    ? "border-blue-600 bg-blue-50 text-blue-800"
                    : "border-gray-200 text-gray-700 hover:border-blue-300"
                }`}
              >
                <span aria-hidden="true">{TIPO_REPORTE_CLIMA[t].emoji}</span>{" "}
                {TIPO_REPORTE_CLIMA[t].label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-base text-gray-700">
            <span aria-hidden="true">🔔</span> A los vecinos les puede llegar
            una notificación con lo que escribas.
          </p>
        </fieldset>

        <label className="block text-sm font-semibold text-gray-700">
          Detalle <span className="font-normal text-gray-500">(opcional)</span>
          <textarea
            value={detalle}
            onChange={(e) => setDetalle(e.target.value)}
            rows={3}
            maxLength={300}
            className={`mt-1.5 block w-full border border-gray-500 rounded-xl px-3 py-2.5 text-base text-gray-900 bg-white resize-none focus:ring-2 ${COLOR_CLIMA.foco}`}
          />
        </label>

        <ImageUpload
          label="Fotos"
          multiple
          maxFiles={3}
          value={imagenes}
          onChange={setImagenes}
        />

        <fieldset>
          <legend className="text-sm font-semibold text-gray-700">
            ¿Dónde?
          </legend>
          <p className="mt-1 text-base text-gray-700">
            Con el dedo, tocá el mapa para marcar el lugar.
          </p>
          <SelectorUbicacion marcado={punto !== null} onChange={setPunto} />
          <p
            role="status"
            className="mt-1.5 text-base font-semibold text-gray-700"
          >
            {punto ? "✓ Punto marcado" : "Aún no marcaste el punto"}
          </p>
        </fieldset>

        {error && (
          <p
            role="alert"
            className="text-base text-red-700 bg-red-50 rounded-lg px-4 py-2.5"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={enviando}
          className="w-full min-h-[52px] bg-blue-600 text-white text-lg font-semibold rounded-xl hover:bg-blue-700 disabled:opacity-60"
        >
          {enviando ? "Enviando…" : "Enviar reporte"}
        </button>
      </form>
    </div>
  );
}
