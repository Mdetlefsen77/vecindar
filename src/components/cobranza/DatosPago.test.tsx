// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import DatosPago from "./DatosPago";

afterEach(cleanup);

describe("DatosPago", () => {
  it("I-235 los tres botones de copiar tienen min-w-[48px] y min-h-[48px]", () => {
    render(<DatosPago />);
    for (const nombre of ["Copiar Alias", "Copiar CBU/CVU", "Copiar Titular"]) {
      const boton = screen.getByRole("button", { name: nombre });
      expect(boton.classList.contains("min-w-[48px]")).toBe(true);
      expect(boton.classList.contains("min-h-[48px]")).toBe(true);
    }
  });
});
