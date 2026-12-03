// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import InvitarVecino from "./InvitarVecino";

afterEach(cleanup);

function renderizar() {
  render(
    <InvitarVecino
      codigo="ABC123"
      registros={0}
      sumados={0}
      cuota={null}
      descuento={null}
    />,
  );
}

describe("InvitarVecino", () => {
  it("I-225 · el botón Invitar por WhatsApp se lee: verde oscuro, también al pasar el mouse", () => {
    renderizar();
    const boton = screen.getByRole("button", { name: "Invitar por WhatsApp" });
    expect(boton.classList.contains("bg-green-700")).toBe(true);
    expect(boton.classList.contains("hover:bg-green-800")).toBe(true);
    expect(boton.classList.contains("bg-green-500")).toBe(false);
  });

  it("I-226 · el foco del botón Invitar por WhatsApp se ve: anillo blanco", () => {
    renderizar();
    const boton = screen.getByRole("button", { name: "Invitar por WhatsApp" });
    expect(boton.classList.contains("focus-visible:ring-white")).toBe(true);
    expect(boton.classList.contains("focus-visible:ring-green-200")).toBe(
      false,
    );
  });
});
