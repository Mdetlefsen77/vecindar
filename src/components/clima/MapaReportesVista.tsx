"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import ReportesClimaLayer from "@/components/map/ReportesClimaLayer";
import {
  BARRIO_CENTER,
  BARRIO_ZOOM,
  OSM_TILE_URL,
} from "@/lib/barrio/constantes";
import type { PinClima } from "./MapaReportes";

export default function MapaReportesVista({
  reportes,
}: {
  reportes: PinClima[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);

  useEffect(() => {
    const m = L.map(containerRef.current!).setView(BARRIO_CENTER, BARRIO_ZOOM);
    L.tileLayer(OSM_TILE_URL, {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(m);
    setMap(m);
    return () => {
      m.remove();
    };
  }, []);

  return (
    <div className="rounded-2xl overflow-hidden border border-gray-200">
      <div ref={containerRef} style={{ height: "220px" }} />
      {map && <ReportesClimaLayer map={map} reportes={reportes} />}
    </div>
  );
}
