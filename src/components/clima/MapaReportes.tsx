"use client";

import dynamic from "next/dynamic";
import type { TIPO_REPORTE_CLIMA } from "@/lib/clima";

export type PinClima = {
  id: number;
  tipo: keyof typeof TIPO_REPORTE_CLIMA;
  detalle: string | null;
  imagenes: string[];
  latitud: number;
  longitud: number;
  createdAt: Date;
};

// Leaflet solo funciona en el cliente.
const MapaReportesVista = dynamic(() => import("./MapaReportesVista"), {
  ssr: false,
  loading: () => (
    <div
      className="rounded-2xl bg-gray-100 animate-pulse"
      style={{ height: "360px" }}
    />
  ),
});

export default function MapaReportes({ reportes }: { reportes: PinClima[] }) {
  return <MapaReportesVista reportes={reportes} />;
}
