"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ComentarioForm({
  incidenteId,
}: {
  incidenteId: number;
}) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/incidentes/${incidenteId}/comentarios`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texto }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error);
      return;
    }
    setTexto("");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit}>
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        aria-label="Escribí un comentario"
        maxLength={1000}
      />
      <button type="submit" disabled={!texto.trim()}>
        Comentar
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
