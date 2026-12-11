import { z } from "zod";
import { TipoAviso, TipoConfirmacion } from "@/generated/enums";

// Solo fotos que dejó POST /api/uploads: https, origen exacto de
// NEXT_PUBLIC_SUPABASE_URL y bucket "images" con la forma
// images/<uuid>.<ext>, sin query ni fragmento. Con pipe, el filtro solo corre
// si z.url() pasó (con refine, new URL lanzaría con una entrada que no es URL).
// Nombre que arma /api/uploads: uuid y una extensión de MIME_EXT.
const NOMBRE_SUBIDO =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|gif|heic|heif)$/;

export const fotoDeLaSubida = z.url({ protocol: /^https$/ }).pipe(
  z.string().refine((foto) => {
    const origen = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!origen) return false;
    const prefijo = `${new URL(origen).origin}/storage/v1/object/public/images/`;
    return (
      foto.startsWith(prefijo) && NOMBRE_SUBIDO.test(foto.slice(prefijo.length))
    );
  }),
);

export const avisoSchema = z.object({
  tipo: z.enum(TipoAviso, "Elegí qué tipo de aviso es."),
  ubicacion: z
    .string()
    .trim()
    .min(3, "Contá dónde es (ej. calle K esq. 3).")
    .max(100, "La ubicación es demasiado larga."),
  detalle: z
    .string()
    .trim()
    .max(500, "El detalle es demasiado largo.")
    .nullish()
    .transform((v) => (v ? v : null)),
  imagenes: z
    .array(fotoDeLaSubida)
    .max(3, "Podés subir hasta 3 fotos.")
    .default([]),
  duracion: z.enum(["H6", "H24", "D3"], "Elegí cuánto dura el aviso."),
});

export const confirmacionAvisoSchema = z.object({
  tipo: z.enum(TipoConfirmacion),
});
