import { z } from "zod";
import { TipoReporteClima } from "@/generated/enums";

export const reporteClimaSchema = z.object({
  tipo: z.enum(TipoReporteClima),
  detalle: z.string(),
  latitud: z.number(),
  longitud: z.number(),
});
