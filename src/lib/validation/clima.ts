import { z } from "zod";
import { TipoReporteClima } from "@/generated/enums";

const SIN_PUNTO = "Marcá en el mapa dónde es, dentro del barrio.";

export const reporteClimaSchema = z.object({
  tipo: z.enum(TipoReporteClima, { error: "Elegí qué pasa." }),
  detalle: z
    .string()
    .trim()
    .max(300, { error: "El detalle es demasiado largo." })
    .optional()
    .transform((d) => d || null),
  latitud: z
    .number({ error: SIN_PUNTO })
    .min(-31.5025, { error: SIN_PUNTO })
    .max(-31.49, { error: SIN_PUNTO }),
  longitud: z
    .number({ error: SIN_PUNTO })
    .min(-64.283, { error: SIN_PUNTO })
    .max(-64.272, { error: SIN_PUNTO }),
});
