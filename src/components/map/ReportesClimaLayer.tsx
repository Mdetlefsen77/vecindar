"use client";

import { useEffect } from "react";
import L from "leaflet";
import type { PinClima } from "@/components/clima/MapaReportes";
import { TIPO_REPORTE_CLIMA } from "@/lib/clima";
import { tiempoRelativo } from "@/lib/fechas";
import { escapeHtml } from "./html";

export default function ReportesClimaLayer({
  map,
  reportes,
}: {
  map: L.Map;
  reportes: PinClima[];
}) {
  useEffect(() => {
    const marcadores = reportes.map((reporte) => {
      const { emoji, label } = TIPO_REPORTE_CLIMA[reporte.tipo];
      const detalle = reporte.detalle
        ? `<p style="margin:0 0 6px; font-size:16px; color:#374151; line-height:1.4; white-space:pre-line">${escapeHtml(reporte.detalle)}</p>`
        : "";
      const cantidad = reporte.imagenes.length;
      const fotos = reporte.imagenes
        .map((url, i) => {
          const src = escapeHtml(url);
          const alt =
            cantidad > 1
              ? `Foto ${i + 1} de ${cantidad} del reporte: ${label}`
              : `Foto del reporte: ${label}`;
          const proporcion = cantidad > 1 ? "1" : "16/9";
          return `<a href="${src}" target="_blank" rel="noopener noreferrer"><img src="${src}" alt="${alt}" style="width:100%;aspect-ratio:${proporcion};object-fit:cover;border-radius:12px"></a>`;
        })
        .join("");
      const galeria = `<div style="display:grid;gap:8px;grid-template-columns:repeat(${cantidad},1fr)">${fotos}</div>`;
      // 92 px: los 60 de los botones de zoom y lo que el globo suma al texto.
      const ancho = Math.min(240, map.getSize().x - 92);
      return L.marker([reporte.latitud, reporte.longitud], {
        icon: L.divIcon({
          html: `<div aria-hidden="true" style="width:44px; height:44px; box-sizing:border-box; border-radius:50%; background:#e0f2fe; border:2px solid #0284c7; box-shadow:0 2px 6px rgba(0,0,0,0.35); display:flex; align-items:center; justify-content:center; font-size:22px;">${emoji}</div>`,
          className: "",
          iconSize: [44, 44],
          popupAnchor: [0, -22],
        }),
        title: `Reporte: ${label}`,
      })
        .bindPopup(
          () =>
            `<h3 style="margin:0 0 4px; font-size:17px; font-weight:700; color:#111827;">${emoji} ${label}</h3>${detalle}${galeria}<p style="margin:8px 0 0; font-size:14px; color:#4b5563;">${tiempoRelativo(reporte.createdAt)}</p>`,
          {
            minWidth: ancho,
            maxWidth: ancho,
            maxHeight: map.getSize().y - 60,
            // Que el globo no quede debajo de los botones de zoom.
            autoPanPaddingTopLeft: L.point(60, 10),
          },
        )
        .addTo(map);
    });
    return () => marcadores.forEach((marcador) => marcador.remove());
  }, [map, reportes]);

  return null;
}
