// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({ signOut: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
  usePathname: () => "/inicio",
}));
vi.mock("./PushNotificationToggle", () => ({ default: () => null }));

import MobileHeader from "./MobileHeader";

afterEach(cleanup);

describe("MobileHeader", () => {
  it("I-234 el botón 'Abrir menú de cuenta' mide w-12 h-12 y no w-9 ni h-9", () => {
    render(
      <MobileHeader userName="Ana" userEmail="ana@x.com" userRole="VECINO" />,
    );
    const boton = screen.getByRole("button", { name: "Abrir menú de cuenta" });
    expect(boton.classList.contains("w-12")).toBe(true);
    expect(boton.classList.contains("h-12")).toBe(true);
    expect(boton.classList.contains("w-9")).toBe(false);
    expect(boton.classList.contains("h-9")).toBe(false);
  });

  it.each([
    ["VECINO", "Vecino"],
    ["REFERENTE_MANZANA", "Referente de manzana"],
    ["SEGURIDAD", "Guardia"],
    ["TESORERO", "Tesorería"],
    ["ADMIN", "Administración"],
  ])(
    "I-236 con el menú abierto, %s se ve como '%s' y no como el enum",
    (rol, etiqueta) => {
      render(
        <MobileHeader userName="Ana" userEmail="ana@x.com" userRole={rol} />,
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Abrir menú de cuenta" }),
      );
      expect(screen.getByText(etiqueta)).toBeTruthy();
      expect(screen.queryByText(rol)).toBeNull();
    },
  );

  it("I-238 con el menú abierto, 'Salir' es text-gray-700 con hover:text-blue-600 y sin clases red-*", () => {
    render(
      <MobileHeader userName="Ana" userEmail="ana@x.com" userRole="VECINO" />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir menú de cuenta" }),
    );
    const salir = screen.getByRole("button", { name: "Salir" });
    expect(salir.classList.contains("text-gray-700")).toBe(true);
    expect(salir.classList.contains("hover:text-blue-600")).toBe(true);
    expect(Array.from(salir.classList).some((c) => c.includes("red-"))).toBe(
      false,
    );
  });
});
