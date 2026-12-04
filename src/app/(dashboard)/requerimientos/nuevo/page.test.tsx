// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/components/forms/ImageUpload", () => ({
  default: () => null,
}));

import NuevoRequerimientoPage from "./page";

afterEach(() => cleanup());

describe("requerimientos/nuevo", () => {
  it.each([["Título"], ["Descripción"]])(
    "I-251 el campo %s tiene borde y placeholder gray-500 y anillo de foco de marca",
    (etiqueta) => {
      render(<NuevoRequerimientoPage />);
      const campo = screen.getByLabelText(new RegExp(etiqueta));
      expect(campo.classList.contains("border-gray-500")).toBe(true);
      expect(campo.classList.contains("placeholder-gray-500")).toBe(true);
      expect(campo.classList.contains("focus:ring-brand")).toBe(true);
      expect(campo.classList.contains("border-gray-200")).toBe(false);
      expect(campo.classList.contains("placeholder-gray-400")).toBe(false);
      expect(campo.classList.contains("focus:ring-blue-300")).toBe(false);
    },
  );
});
