// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/components/forms/ImageUpload", () => ({
  default: () => null,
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
});
