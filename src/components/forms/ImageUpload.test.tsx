// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));

import ImageUpload from "./ImageUpload";

afterEach(cleanup);

function montar() {
  render(
    <ImageUpload
      multiple
      portada
      value={["/a.jpg", "/b.jpg"]}
      onChange={() => {}}
    />,
  );
}

describe("ImageUpload · portada", () => {
  it.each([
    ["la etiqueta Portada", () => screen.getByText("Portada")],
    [
      'el botón "Usar la foto 2 de portada"',
      () => screen.getByRole("button", { name: "Usar la foto 2 de portada" }),
    ],
  ])("I-257 %s tiene text-sm y no text-[11px]", (_nombre, buscar) => {
    montar();
    const el = buscar();
    expect(el.classList.contains("text-sm")).toBe(true);
    expect(el.classList.contains("text-[11px]")).toBe(false);
  });
});
