// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import ComentarioForm from "./ComentarioForm";

afterEach(() => cleanup());

describe("ComentarioForm", () => {
  it("I-252 el campo del comentario tiene borde y placeholder gray-500 y anillo de foco de marca", () => {
    render(<ComentarioForm requerimientoId={1} />);
    const campo = screen.getByLabelText("Escribí un comentario");
    expect(campo.classList.contains("border-gray-500")).toBe(true);
    expect(campo.classList.contains("placeholder-gray-500")).toBe(true);
    expect(campo.classList.contains("focus:ring-brand")).toBe(true);
    expect(campo.classList.contains("border-gray-200")).toBe(false);
    expect(campo.classList.contains("placeholder-gray-400")).toBe(false);
    expect(campo.classList.contains("focus:ring-blue-300")).toBe(false);
  });
});
