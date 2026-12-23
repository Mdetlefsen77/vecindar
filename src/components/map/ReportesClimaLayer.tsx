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
    reportes.forEach((reporte) => {
      const { emoji, label } = TIPO_REPORTE_CLIMA[reporte.tipo];
      const detalle = reporte.detalle
        ? `<p style="white-space:pre-line">${escapeHtml(reporte.detalle)}</p>`
        : "";
      L.marker([reporte.latitud, reporte.longitud], {
        icon: L.divIcon({
          html: `<div style="width:44px; height:44px; box-sizing:border-box; border-radius:50%; background:#e0f2fe; border:2px solid #0ea5e9; box-shadow:0 2px 6px rgba(0,0,0,0.35); display:flex; align-items:center; justify-content:center; font-size:22px;">${emoji}</div>`,
          className: "",
          iconSize: [44, 44],
        }),
        title: `Reporte: ${label}`,
      })
        .bindPopup(
          () =>
            `<h3>${emoji} ${label}</h3>${detalle}<p>${tiempoRelativo(reporte.createdAt)}</p>`,
        )
        .addTo(map);
    });
  }, [map, reportes]);

  return null;
}
