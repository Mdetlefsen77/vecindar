// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("./SelectorUbicacionLazy", () => ({
  default: () => <div data-testid="selector-ubicacion" />,
}));
vi.mock("@/components/forms/ImageUpload", () => ({
  default: () => <div data-testid="image-upload" />,
}));

import NuevoIncidentePage from "./page";

afterEach(cleanup);

function clases(nombre: string) {
  return Array.from(screen.getByRole("button", { name: nombre }).classList);
}

describe("NuevoIncidentePage", () => {
  it("I-214 el tipo elegido va en naranja y ninguno en rojo", () => {
    render(<NuevoIncidentePage />);
    const elegido = ["border-orange-700", "bg-orange-50", "text-orange-800"];

    const robo = clases("🔴 Robo");
    for (const c of elegido) expect(robo).toContain(c);
    expect(robo.filter((c) => c.includes("red-"))).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "🟡 Sospechoso" }));

    const sospechoso = clases("🟡 Sospechoso");
    for (const c of elegido) expect(sospechoso).toContain(c);
    expect(sospechoso.filter((c) => c.includes("red-"))).toEqual([]);

    const roboAhora = clases("🔴 Robo");
    for (const c of elegido) expect(roboAhora).not.toContain(c);
  });

  it("I-215 un tipo sin elegir se resalta en naranja al pasar el mouse, no en rojo", () => {
    render(<NuevoIncidentePage />);

    const sospechoso = clases("🟡 Sospechoso");
    expect(sospechoso).toContain("hover:border-orange-600");
    expect(sospechoso).not.toContain("hover:border-red-300");
  });

  it("I-216 el botón Reportar incidente va en naranja y ninguna clase en rojo", () => {
    render(<NuevoIncidentePage />);

    const boton = clases("Reportar incidente");
    expect(boton).toContain("bg-orange-700");
    expect(boton).toContain("hover:bg-orange-800");
    expect(boton.filter((c) => c.includes("red-"))).toEqual([]);
  });
});
