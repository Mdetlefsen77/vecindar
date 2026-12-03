/**
 * Nombre para mostrar: "Nombre Apellido". Tolera `apellido` vacío/ausente
 * (filas viejas anteriores a la migración `add_apellido_usuario`).
 */
export function nombreCompleto(u: {
  nombre: string;
  apellido?: string | null;
}): string {
  return u.apellido ? `${u.nombre} ${u.apellido}` : u.nombre;
}

/** Rol de la sesión en lenguaje del vecino (nunca el enum). */
export const ETIQUETA_ROL: Record<string, string> = {
  VECINO: "Vecino",
  REFERENTE_MANZANA: "Referente de manzana",
  SEGURIDAD: "Guardia",
  TESORERO: "Tesorería",
  ADMIN: "Administración",
};
