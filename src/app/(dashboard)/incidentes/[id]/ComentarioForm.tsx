"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const MENSAJE_ERROR = "Error al enviar el comentario.";

export default function ComentarioForm({
  incidenteId,
}: {
  incidenteId: number;
}) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      const res = await fetch(`/api/incidentes/${incidenteId}/comentarios`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texto }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? MENSAJE_ERROR);
        return;
      }
      setTexto("");
      router.refresh();
    } catch {
      setError(MENSAJE_ERROR);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-xl border border-gray-200 p-4"
    >
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        aria-label="Escribí un comentario"
        placeholder="Escribí un comentario..."
        rows={3}
        maxLength={1000}
        className="w-full text-sm border border-gray-500 rounded-lg px-3 py-2.5 text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-600 resize-none"
      />
      {error && (
        <p role="alert" className="text-sm text-red-700 mt-1">
          {error}
        </p>
      )}
      <div className="flex justify-end mt-2">
        <button
          type="submit"
          disabled={!texto.trim() || enviando}
          className="bg-orange-700 hover:bg-orange-800 disabled:opacity-50 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
        >
          {enviando ? "Enviando..." : "Comentar"}
        </button>
      </div>
    </form>
  );
}
