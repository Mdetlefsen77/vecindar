import { z } from "zod";

export const suscripcionPushSchema = z.object({
  endpoint: z.string().min(1).max(2048),
  keys: z.object({
    p256dh: z.string().min(1).max(256),
    auth: z.string().min(1).max(64),
  }),
});

export const eliminarSuscripcionPushSchema = z.object({
  endpoint: z.string().min(1),
});

const SERVICIO_PUSH_CONOCIDO =
  /^https:\/\/(?![^/]{254})((fcm|android)\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+(push\.apple|notify\.windows)\.com)\/[!-~]+$/;

export function esServicioPushConocido(endpoint: string): boolean {
  return SERVICIO_PUSH_CONOCIDO.test(endpoint);
}

export type SuscripcionPushInput = z.infer<typeof suscripcionPushSchema>;
export type EliminarSuscripcionPushInput = z.infer<
  typeof eliminarSuscripcionPushSchema
>;
