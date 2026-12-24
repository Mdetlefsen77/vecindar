import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("exigirCuenta", () => {
  it("U-115 · sin sesión va a /login sin buscar la cuenta", async () => {
    auth.mockResolvedValue(null);

    await expect(exigirCuenta()).rejects.toThrow("NEXT_REDIRECT /login");
    expect(findUnique).not.toHaveBeenCalled();
  });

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

  it("U-117 · desaprobada y con la prueba vencida va solo a /cuenta-no-aprobada", async () => {
    auth.mockResolvedValue({ user: { id: "23", role: "VECINO" } });
    findUnique.mockResolvedValue({
      verificado: false,
      pruebaHasta: new Date("2000-01-01T00:00:00.000Z"),
    });

    await expect(exigirCuenta()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/cuenta-no-aprobada");
  });

  it("U-118 · la cuenta aprobada y definitiva, o que no está en la base, recibe su sesión", async () => {
    auth.mockResolvedValue({ user: { id: "23", role: "VECINO" } });

    findUnique.mockResolvedValue({ verificado: true, pruebaHasta: null });
    await expect(exigirCuenta()).resolves.toEqual({
      user: { id: "23", role: "VECINO" },
    });

    findUnique.mockResolvedValue(null);
    await expect(exigirCuenta()).resolves.toEqual({
      user: { id: "23", role: "VECINO" },
    });
  });

  it("U-119 · si falla la búsqueda de la cuenta, lanza ese mismo error", async () => {
    auth.mockResolvedValue({ user: { id: "23", role: "VECINO" } });
    const error = new Error("base caída");
    findUnique.mockRejectedValue(error);

    await expect(exigirCuenta()).rejects.toBe(error);
  });
});
