import type { CategoriaReq, TipoAlertaMascota } from "@/generated/enums";

// Mismo mapeo que CATEGORIA_REQ_LABEL en src/app/api/requerimientos/route.ts
// (no exportado ahí, se duplica acá — mismo criterio que TIPO_INCIDENTE_LABEL
// en incidentes/route.ts: cada módulo tiene el suyo).
const CATEGORIA_REQ_LABEL: Record<CategoriaReq, string> = {
  ILUMINACION: "Iluminación",
  PODA: "Poda",
  CALLES: "Calles",
  LIMPIEZA: "Limpieza",
  SEGURIDAD: "Seguridad",
  INFRAESTRUCTURA: "Infraestructura",
  OTRO: "Otro",
};

export interface AutorPlantilla {
  nombre: string;
  apellido: string;
  ocultarNombreEnPublicacionExterna: boolean;
}

/**
 * Nombre + inicial del apellido (D1, docs/proposal-whatsapp-bridge.md §13),
 * o "Un vecino" si el usuario optó por no mostrarse.
 */
function nombrePublico(autor: AutorPlantilla): string {
  if (autor.ocultarNombreEnPublicacionExterna) return "Un vecino";
  const inicial = autor.apellido.trim() ? `${autor.apellido.trim()[0]}.` : "";
  return inicial ? `${autor.nombre} ${inicial}` : autor.nombre;
}

/**
 * Primeras 5 palabras de un texto libre, en una sola línea, con "…" solo si
 * se cortó algo. Vacío si no hay palabras. Lo usan el aviso, el incidente, el pedido y la mascota.
 */
function adelanto(texto: string | null): string {
  const palabras = texto?.split(/\s+/).filter(Boolean) ?? [];
  return `${palabras.slice(0, 5).join(" ")}${palabras.length > 5 ? "…" : ""}`;
}

/**
 * Plantillas del mensaje "teaser" (spec funcional §4 y §7): tipo de evento,
 * autor, fecha implícita (se comparte al momento) y el link — nunca
 * ubicación exacta, fotos, ni datos de contacto. De la descripción solo sale
 * el adelanto de 5 palabras (incidente, aviso, pedido y mascota).
 */
/**
 * Oficio del catálogo. A diferencia del resto no es un teaser de un evento,
 * pero mantiene la regla de no sacar datos de contacto de la app: sin
 * teléfono ni manzana, solo el link (CA-06.2).
 */
export function plantillaOficio(
  autor: AutorPlantilla,
  titulo: string,
  recomendaciones: number,
  link: string,
  promo?: { titulo: string; precio: string | null; vencimiento: string } | null,
): string {
  const aval =
    recomendaciones === 0
      ? "✨ Nuevo en Oficios y servicios"
      : `👍 Recomendado por ${recomendaciones} vecino${recomendaciones === 1 ? "" : "s"}`;
  if (promo) {
    const precio = promo.precio ? `\n💲 ${promo.precio}` : "";
    return `🔥 PROMO DEL BARRIO\n\n*${promo.titulo}*${precio}\n⏳ ${promo.vencimiento}\n\n${titulo} — ${nombrePublico(autor)}\n${aval}\n\nMirá el detalle y contactalo en Vecindar 👉 ${link}`;
  }
  return `🧰 OFICIOS Y SERVICIOS DEL BARRIO\n\n*${titulo}* — ${nombrePublico(autor)}\n${aval}\n\nMirá el detalle y contactalo en Vecindar 👉 ${link}`;
}

/**
 * Aviso del barrio. A diferencia de los teasers lleva el contenido (qué pasa y
 * dónde): el aviso existe para que los vecinos se enteren, y no tiene datos
 * personales. Sí mantiene el nombre público del autor.
 */
export function plantillaAviso(
  autor: AutorPlantilla,
  aviso: {
    emoji: string;
    tipo: string;
    ubicacion: string;
    detalle: string | null;
    vencimiento: string;
  },
  link: string,
): string {
  const resumen = adelanto(aviso.detalle);
  const detalle = resumen ? `\n${resumen}` : "";
  return `${aviso.emoji} AVISO DEL BARRIO: ${aviso.tipo.toUpperCase()}\n\n📍 *${aviso.ubicacion}*${detalle}\n\nAvisó ${nombrePublico(autor)} · ${aviso.vencimiento.toLowerCase()}\n\nSi ya se resolvió, avisá en Vecindar 👉 ${link}`;
}

/**
 * Reporte de clima de un vecino. Como el aviso, lleva el contenido (qué pasa
 * y el adelanto del detalle): existe para que el barrio se entere. Sin el
 * punto del mapa: la ubicación exacta se ve solo en la app.
 */
export function plantillaClima(
  autor: AutorPlantilla,
  reporte: { emoji: string; tipo: string; detalle: string | null; hace: string },
  link: string,
): string {
  const resumen = adelanto(reporte.detalle);
  const detalle = resumen ? `\n\n${resumen}` : "";
  return `${reporte.emoji} REPORTE DEL CLIMA: ${reporte.tipo.toUpperCase()}${detalle}\n\nReportó ${nombrePublico(autor)} · ${reporte.hace}\n\nMirá las fotos y dónde es en Vecindar 👉 ${link}`;
}

export function plantillaIncidente(
  autor: AutorPlantilla,
  descripcion: string,
  link: string,
): string {
  const resumen = adelanto(descripcion);
  const parrafo = resumen ? `${resumen}\n\n` : "";
  return `🚨 NUEVO INCIDENTE\n\n${nombrePublico(autor)} reportó un incidente de seguridad en el barrio.\n\n${parrafo}Ver detalle 👉 ${link}`;
}

export function plantillaRequerimiento(
  autor: AutorPlantilla,
  categoria: CategoriaReq,
  descripcion: string,
  link: string,
): string {
  const de = categoria === "OTRO" ? "" : ` de ${CATEGORIA_REQ_LABEL[categoria]}`;
  const resumen = adelanto(descripcion);
  const parrafo = resumen ? `${resumen}\n\n` : "";
  return `📋 NUEVO PEDIDO\n\n${nombrePublico(autor)} cargó un pedido${de}.\n\n${parrafo}Ver detalle 👉 ${link}`;
}

export function plantillaMascota(
  autor: AutorPlantilla,
  tipo: TipoAlertaMascota,
  descripcion: string,
  link: string,
): string {
  const esPerdida = tipo === "PERDIDA";
  const encabezado = esPerdida ? "🐕 MASCOTA PERDIDA" : "🐾 MASCOTA ENCONTRADA";
  const accion = esPerdida
    ? "publicó la búsqueda de una mascota"
    : "avisó que encontró una mascota";
  const resumen = adelanto(descripcion);
  const parrafo = resumen ? `${resumen}\n\n` : "";
  return `${encabezado}\n\n${nombrePublico(autor)} ${accion}.\n\n${parrafo}Ver detalle 👉 ${link}`;
}
