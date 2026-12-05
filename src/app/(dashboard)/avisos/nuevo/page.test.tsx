// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
const { imageUploadProps } = vi.hoisted(() => ({
  imageUploadProps: vi.fn(),
}));
vi.mock("@/components/forms/ImageUpload", () => ({
  default: (props: unknown) => {
    imageUploadProps(props);
    return null;
  },
}));

import NuevoAvisoPage from "./page";

afterEach(() => cleanup());

describe("avisos/nuevo", () => {
  it.each([["¿Dónde?"], ["Detalle"]])(
    "I-250 el campo %s tiene borde gray-500 y anillo de foco de marca",
    (etiqueta) => {
      render(<NuevoAvisoPage />);
      const campo = screen.getByLabelText(new RegExp(etiqueta));
      expect(campo.classList.contains("border-gray-500")).toBe(true);
      expect(campo.classList.contains("focus:ring-2")).toBe(true);
      expect(campo.classList.contains("focus:ring-brand")).toBe(true);
      expect(campo.classList.contains("border-gray-300")).toBe(false);
    },
  );

  it("I-253 el error de enviar sin elegir tipo está en text-red-700", () => {
    render(<NuevoAvisoPage />);
    fireEvent.click(screen.getByRole("button", { name: /publicar/i }));
    const alerta = screen.getByRole("alert");
    expect(alerta.textContent).toBe("Elegí qué tipo de aviso es.");
    expect(alerta.classList.contains("text-red-700")).toBe(true);
    expect(alerta.classList.contains("text-red-600")).toBe(false);
  });

  it("I-281 · el campo de fotos acepta varias y hasta 3", () => {
    render(<NuevoAvisoPage />);
    expect(imageUploadProps).toHaveBeenCalledWith(
      expect.objectContaining({ multiple: true, maxFiles: 3 }),
    );
  });
});
