// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/components/forms/ImageUpload", () => ({
  default: () => null,
}));

import NuevaMascotaPage from "./page";

afterEach(() => cleanup());

describe("mascotas/nuevo", () => {
  it.each([
    ["Nombre", /ej: Firulais/],
    ["Descripción", /Raza, color, tamaño/],
    ["Zona", /Cerca de la entrada/],
    ["Contacto", /Teléfono, WhatsApp/],
  ])(
    "I-258 el campo %s tiene borde gray-500, anillo de foco de marca y sin placeholder-*",
    (_campo, placeholder) => {
      render(<NuevaMascotaPage />);
      const campo = screen.getByPlaceholderText(placeholder);
      const clases = Array.from(campo.classList);
      expect(clases).toContain("border-gray-500");
      expect(clases).toContain("focus:ring-2");
      expect(clases).toContain("focus:ring-brand");
      expect(clases).not.toContain("border-gray-300");
      expect(clases).not.toContain("focus:ring-blue-500");
      expect(clases.some((c) => c.startsWith("placeholder-"))).toBe(false);
    },
  );

  it("I-259 el error de campos obligatorios es un alert en text-red-700", () => {
    render(<NuevaMascotaPage />);
    fireEvent.click(screen.getByRole("button", { name: /Publicar alerta/ }));
    const alerta = screen.getByRole("alert");
    expect(alerta.textContent).toBe(
      "Descripción, zona y contacto son obligatorios.",
    );
    expect(alerta.classList).toContain("text-red-700");
    expect(alerta.classList).not.toContain("text-red-600");
  });
});
