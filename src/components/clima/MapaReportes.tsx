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

export default function MapaReportes(props: { reportes: PinClima[] }) {
  return null;
}
