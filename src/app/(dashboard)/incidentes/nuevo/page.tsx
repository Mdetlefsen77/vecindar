"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ImageUpload from "@/components/forms/ImageUpload";
import SelectorUbicacion from "./SelectorUbicacionLazy";

const TIPOS = [
  { value: "ROBO", label: "🔴 Robo" },
  { value: "ROBO_TENTATIVA", label: "🟠 Intento de robo" },
  { value: "SOSPECHOSO", label: "🟡 Sospechoso" },
  { value: "VANDALISMO", label: "🟣 Vandalismo" },
  { value: "OTRO", label: "⚫ Otro" },
];

export default function NuevoIncidentePage() {
  const router = useRouter();
  const [tipo, setTipo] = useState("ROBO");
  const [descripcion, setDescripcion] = useState("");
  const [ubicacionText, setUbicacionText] = useState("");
  const [coordenadas, setCoordenadas] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [imagenes, setImagenes] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!descripcion.trim()) {
      setError("La descripción es obligatoria.");
      return;
    }
    if (!coordenadas) {
      setError("Tocá el mapa para indicar la ubicación del incidente.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/incidentes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo,
          descripcion,
          ubicacionText: ubicacionText || null,
          latitud: coordenadas.lat,
          longitud: coordenadas.lng,
          imagenes,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Error al reportar el incidente.");
      }

      router.push("/incidentes");
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link
          href="/incidentes"
          aria-label="Volver"
          className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
        >
          <svg
            aria-hidden="true"
            className="w-5 h-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Reportar incidente
          </h1>
          <p className="text-sm text-gray-500">Marcá la ubicación en el mapa</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Mapa para marcar ubicación */}
        <fieldset>
          <legend className="block text-sm font-semibold text-gray-700 mb-1.5">
            Ubicación <span className="text-red-500">*</span>
            <span className="font-normal text-gray-500 ml-1">
              — tocá el mapa para marcar
            </span>
          </legend>
          <SelectorUbicacion
            marcado={coordenadas !== null}
            onChange={setCoordenadas}
          />
          {coordenadas ? (
            <p className="text-xs text-green-600 mt-1 font-medium">
              ✓ Ubicación marcada — podés arrastrar el pin para ajustar
            </p>
          ) : (
            <p className="text-xs text-gray-500 mt-1">
              Aún no marcaste la ubicación
            </p>
          )}
        </fieldset>

        {/* Tipo */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-5">
          <fieldset>
            <legend className="block text-sm font-semibold text-gray-700 mb-1.5">
              Tipo de incidente
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {TIPOS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setTipo(t.value)}
                  aria-pressed={tipo === t.value}
                  className={`px-3 py-2 rounded-lg text-sm font-medium border transition-colors text-left ${
                    tipo === t.value
                      ? "bg-orange-50 border-orange-700 text-orange-800"
                      : "bg-white border-gray-200 text-gray-700 hover:border-orange-600"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </fieldset>

          {/* Referencia textual */}
          <div>
            <label
              htmlFor="ubicacionText"
              className="block text-sm font-semibold text-gray-700 mb-1.5"
            >
              Referencia de ubicación{" "}
              <span className="font-normal text-gray-500">(opcional)</span>
            </label>
            <input
              id="ubicacionText"
              type="text"
              value={ubicacionText}
              onChange={(e) => setUbicacionText(e.target.value)}
              placeholder="Ej: Esquina calle Ñ y calle K"
              className="w-full border border-gray-500 rounded-lg px-4 py-2.5 text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-600"
            />
          </div>

          {/* Descripción */}
          <div>
            <label
              htmlFor="descripcion"
              className="block text-sm font-semibold text-gray-700 mb-1.5"
            >
              Descripción <span className="text-red-500">*</span>
            </label>
            <textarea
              id="descripcion"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Describí lo que observaste con el mayor detalle posible..."
              rows={4}
              className="w-full border border-gray-500 rounded-lg px-4 py-2.5 text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-600 resize-none"
            />
          </div>
          {/* Fotos adjuntas */}
          <div>
            <ImageUpload
              multiple
              maxFiles={3}
              label="Fotos adjuntas"
              value={imagenes}
              onChange={setImagenes}
            />
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="text-sm text-red-600 bg-red-50 rounded-lg px-4 py-2.5"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-orange-700 hover:bg-orange-800 disabled:opacity-60 text-white font-semibold py-3 rounded-lg transition-colors"
        >
          {loading ? "Enviando..." : "Reportar incidente"}
        </button>
      </form>
    </div>
  );
}
