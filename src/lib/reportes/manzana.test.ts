import { beforeEach, describe, expect, it, vi } from "vitest";

const { findFirst } = vi.hoisted(() => ({ findFirst: vi.fn() }));

vi.mock("@/lib/prisma/client", () => ({
  prisma: { manzana: { findFirst }, lote: { findUnique: vi.fn() } },
}));

import { resolverManzana } from "./manzana";

describe("resolverManzana (regresión, sin loteId)", () => {
  beforeEach(() => {
    findFirst.mockReset();
  });

  it("I-413 · el punto dentro de la manzana 1 Norte consulta por número y zona", async () => {
    findFirst.mockResolvedValue({ id: 7 });
    const id = await resolverManzana({ latitud: -31.4932, longitud: -64.2784 });
    expect(id).toBe(7);
    expect(findFirst).toHaveBeenCalledWith({
      where: { numero: "1", zona: "Norte" },
      select: { id: true },
    });
  });

  it("I-414 · un punto fuera de todas las manzanas da null y no consulta", async () => {
    const id = await resolverManzana({ latitud: -31.5, longitud: -64.29 });
    expect(id).toBeNull();
    expect(findFirst).not.toHaveBeenCalled();
  });
});
