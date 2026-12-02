// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import AccionesAlerta from "./AccionesAlerta";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AccionesAlerta", () => {
  it("I-212 · el error al avanzar el estado se lee en text-sm text-red-700", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ error: "No se pudo actualizar" }),
      })),
    );
    render(
      <AccionesAlerta alertaId={1} estadoActual="ENVIADO" comentarios={[]} />,
    );
    fireEvent.click(screen.getByText("✅ Marcar como recibida"));
    const mensaje = await screen.findByText("No se pudo actualizar");
    expect(Array.from(mensaje.classList)).toEqual(
      expect.arrayContaining(["text-sm", "text-red-700"]),
    );
  });
});
