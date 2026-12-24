"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import ReportesClimaLayer from "@/components/map/ReportesClimaLayer";
import { BARRIO_ZOOM, OSM_TILE_URL } from "@/lib/barrio/constantes";
import type { PinClima } from "./MapaReportes";

export default function MapaReportesVista({
  reportes,
}: {
  reportes: PinClima[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);

  useEffect(() => {
    const m = L.map(containerRef.current!, { scrollWheelZoom: false });
    L.tileLayer(OSM_TILE_URL, {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(m);
    setMap(m);
    return () => {
      m.remove();
    };
  }, []);

  useEffect(() => {
    // El margen es medio marcador, para que ninguno quede cortado en el borde.
    map?.fitBounds(
      reportes.map((r) => [r.latitud, r.longitud]),
      { padding: [22, 22], maxZoom: BARRIO_ZOOM },
    );
  }, [map, reportes]);

  return (
    // `isolate` encierra los z-index de Leaflet: sin él tapan las barras fijas.
    <div className="isolate rounded-2xl overflow-hidden border border-gray-200">
      <div ref={containerRef} style={{ height: "360px" }} />
      {map && <ReportesClimaLayer map={map} reportes={reportes} />}
    </div>
  );
}
