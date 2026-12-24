import { z } from "zod";

export const suscripcionPushSchema = z.object({
  endpoint: z.string().min(1),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

export const eliminarSuscripcionPushSchema = z.object({
  endpoint: z.string().min(1),
});

export function esServicioPushConocido(endpoint: string): boolean {
  return endpoint.startsWith("https://fcm.googleapis.com/");
}

export type SuscripcionPushInput = z.infer<typeof suscripcionPushSchema>;
export type EliminarSuscripcionPushInput = z.infer<
  typeof eliminarSuscripcionPushSchema
>;
