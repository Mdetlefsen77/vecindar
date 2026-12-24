import { afterEach, describe, expect, it, vi } from "vitest";

const { auth, findUnique, redirect } = vi.hoisted(() => ({
  auth: vi.fn(),
  findUnique: vi.fn(),
  redirect: vi.fn((destino: string) => {
    throw new Error(`NEXT_REDIRECT ${destino}`);
  }),
}));

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/prisma/client", () => ({
  prisma: { usuario: { findUnique } },
}));
vi.mock("next/navigation", () => ({ redirect }));

import { exigirCuenta } from "@/lib/cuenta";

afterEach(() => {
  vi.useRealTimers();
});

describe("exigirCuenta", () => {
  it("U-116 · la prueba que vence antes o justo ahora va a /prueba-finalizada; 1 ms después todavía pasa", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-24T12:00:00.000Z") });
    const session = { user: { id: "23", role: "VECINO" } };
    auth.mockResolvedValue(session);
    const cuentaQueVence = (pruebaHasta: string) =>
      findUnique.mockResolvedValue({
        verificado: true,
        pruebaHasta: new Date(pruebaHasta),
      });

    for (const vencida of [
      "2026-12-24T11:59:59.999Z",
      "2026-12-24T12:00:00.000Z",
    ]) {
      cuentaQueVence(vencida);
      await expect(exigirCuenta(), vencida).rejects.toThrow(
        "NEXT_REDIRECT /prueba-finalizada",
      );
    }

    cuentaQueVence("2026-12-24T12:00:00.001Z");
    await expect(exigirCuenta()).resolves.toBe(session);
  });
});
