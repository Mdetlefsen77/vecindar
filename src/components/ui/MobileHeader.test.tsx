// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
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
import IconoSeccion, { type IconoNombre } from "./IconoSeccion";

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
      const bloqueUsuario = screen.getByText("Ana")
        .parentElement as HTMLElement;
      expect(within(bloqueUsuario).getByText(etiqueta)).toBeTruthy();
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

  it("I-332 con el menú abierto, el svg del botón Salir tiene w-6 h-6", () => {
    render(
      <MobileHeader userName="Ana" userEmail="ana@x.com" userRole="VECINO" />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir menú de cuenta" }),
    );
    const salir = screen.getByRole("button", { name: "Salir" });
    const svg = salir.querySelector("svg") as SVGElement;
    expect(svg.classList.contains("w-6")).toBe(true);
    expect(svg.classList.contains("h-6")).toBe(true);
  });

  type Enlace = { label: string; href: string; icono: IconoNombre };
  const SUSCRIPCION: Enlace = {
    label: "Mi suscripción",
    href: "/mi-suscripcion",
    icono: "suscripcion",
  };
  const REPORTES: Enlace = {
    label: "Reportes",
    href: "/reportes",
    icono: "reportes",
  };
  const ADMIN: Enlace = {
    label: "Administración",
    href: "/admin",
    icono: "admin",
  };
  const SEGURIDAD: Enlace = {
    label: "Panel de Seguridad",
    href: "/seguridad",
    icono: "seguridad",
  };
  const COBRANZA: Enlace = {
    label: "Cobranza",
    href: "/admin/cobranza",
    icono: "cobranza",
  };
  const POR_ROL: [string, Enlace[]][] = [
    ["VECINO", [SUSCRIPCION]],
    ["REFERENTE_MANZANA", [SUSCRIPCION]],
    ["SEGURIDAD", [SUSCRIPCION, SEGURIDAD, REPORTES]],
    ["TESORERO", [SUSCRIPCION, COBRANZA]],
    ["ADMIN", [SUSCRIPCION, ADMIN, REPORTES]],
  ];

  it.each(POR_ROL)(
    "I-326 con el menú abierto, %s ve sus accesos con su rótulo, href e ícono de 24 px",
    (rol, esperados) => {
      render(
        <MobileHeader userName="Ana" userEmail="ana@x.com" userRole={rol} />,
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Abrir menú de cuenta" }),
      );
      const nav = screen.getByRole("navigation", { name: "Cuenta" });
      expect(within(nav).getAllByRole("link")).toHaveLength(esperados.length);
      for (const { label, href, icono } of esperados) {
        const enlace = within(nav).getByRole("link", { name: label });
        expect(enlace.getAttribute("href")).toBe(href);
        const svg = enlace.querySelector("svg") as Element;
        expect(svg.getAttribute("class")).toBe("w-6 h-6");
        const esperado = render(<IconoSeccion nombre={icono} />).container
          .firstElementChild as Element;
        expect(svg.outerHTML).toBe(esperado.outerHTML);
      }
    },
  );
});
