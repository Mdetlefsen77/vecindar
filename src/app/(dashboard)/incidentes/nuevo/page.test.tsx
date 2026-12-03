// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("./SelectorUbicacionLazy", () => ({
  default: ({
    onChange,
  }: {
    onChange: (c: { lat: number; lng: number }) => void;
  }) => (
    <div data-testid="selector-ubicacion">
      <button
        type="button"
        onClick={() => onChange({ lat: -31.4, lng: -64.2 })}
      >
        marcar
      </button>
    </div>
  ),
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

  it("I-223 un tipo sin elegir no tiene ninguna clase red-*", () => {
    render(<NuevoIncidentePage />);

    const sospechoso = clases("🟡 Sospechoso");
    expect(sospechoso.filter((c) => c.includes("red-"))).toEqual([]);
  });

  it("I-216 el botón Reportar incidente va en naranja y ninguna clase en rojo", () => {
    render(<NuevoIncidentePage />);

    const boton = clases("Reportar incidente");
    expect(boton).toContain("bg-orange-700");
    expect(boton).toContain("hover:bg-orange-800");
    expect(boton.filter((c) => c.includes("red-"))).toEqual([]);
  });

  it("I-217 los botones de tipo están en un grupo con aria-pressed según el elegido", () => {
    render(<NuevoIncidentePage />);
    const grupo = screen.getByRole("group", { name: "Tipo de incidente" });
    const botones = within(grupo).getAllByRole("button");
    expect(botones).toHaveLength(5);
    const pressed = () =>
      Object.fromEntries(
        botones.map((b) => [b.textContent, b.getAttribute("aria-pressed")]),
      );

    const antes = pressed();
    expect(antes["🔴 Robo"]).toBe("true");
    expect(Object.values(antes).filter((v) => v === "false")).toHaveLength(4);

    fireEvent.click(
      within(grupo).getByRole("button", { name: "🟡 Sospechoso" }),
    );

    const despues = pressed();
    expect(despues["🟡 Sospechoso"]).toBe("true");
    expect(despues["🔴 Robo"]).toBe("false");
    expect(Object.values(despues).filter((v) => v === "false")).toHaveLength(4);
  });

  it("I-218 el mapa está en un grupo cuyo nombre empieza con Ubicación", () => {
    render(<NuevoIncidentePage />);

    const grupo = screen.getByRole("group", { name: /^Ubicación/ });
    expect(within(grupo).getByTestId("selector-ubicacion")).toBeTruthy();
  });

  it.each([
    ["Referencia de ubicación", /^Referencia de ubicación/],
    ["Descripción", /^Descripción/],
  ])(
    "I-219 el campo %s tiene borde, placeholder y foco legibles",
    (_n, nombre) => {
      render(<NuevoIncidentePage />);

      const campo = Array.from(screen.getByLabelText(nombre).classList);
      expect(campo).toContain("border-gray-500");
      expect(campo).toContain("placeholder-gray-500");
      expect(campo).toContain("focus:ring-orange-600");
    },
  );

  it("I-220 el error de descripción vacía se lee en text-red-700", () => {
    render(<NuevoIncidentePage />);

    fireEvent.click(screen.getByRole("button", { name: "Reportar incidente" }));

    const alerta = screen.getByRole("alert");
    expect(alerta.textContent).toBe("La descripción es obligatoria.");
    expect(Array.from(alerta.classList)).toContain("text-red-700");
  });

  it("I-221 la ubicación marcada se lee en text-sm text-green-700", () => {
    render(<NuevoIncidentePage />);

    fireEvent.click(screen.getByRole("button", { name: "marcar" }));

    const mensaje = screen.getByText(/✓ Ubicación marcada/);
    const clasesMensaje = Array.from(mensaje.classList);
    expect(clasesMensaje).toContain("text-sm");
    expect(clasesMensaje).toContain("text-green-700");
  });
});
