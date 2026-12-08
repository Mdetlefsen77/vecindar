// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({ signOut: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
  usePathname: () => "/inicio",
}));
vi.mock("./PushNotificationToggle", () => ({ default: () => null }));

import Sidebar from "./Sidebar";
import IconoSeccion, { type IconoNombre } from "./IconoSeccion";

afterEach(cleanup);

describe("Sidebar", () => {
  it.each([
    ["VECINO", "Vecino"],
    ["REFERENTE_MANZANA", "Referente de manzana"],
    ["SEGURIDAD", "Guardia"],
    ["TESORERO", "Tesorería"],
    ["ADMIN", "Administración"],
  ])(
    "I-237 en el pie de usuario, %s se ve como '%s' y no como el enum",
    (rol, etiqueta) => {
      render(<Sidebar userName="Ana" userEmail="ana@x.com" userRole={rol} />);
      const pie = screen.getByText("ana@x.com").closest("div.border-t");
      expect(pie).not.toBeNull();
      const dentro = within(pie as HTMLElement);
      expect(dentro.getByText(etiqueta)).toBeTruthy();
      expect(dentro.queryByText(rol)).toBeNull();
    },
  );

  it("I-239 el botón Salir es gris oscuro, se pone azul al pasar y no usa rojo", () => {
    render(<Sidebar userName="Ana" userEmail="ana@x.com" userRole="VECINO" />);
    const salir = screen.getByRole("button", { name: /Salir/ });
    expect(salir.classList.contains("text-gray-700")).toBe(true);
    expect(salir.classList.contains("hover:text-blue-600")).toBe(true);
    expect([...salir.classList].some((c) => c.includes("red-"))).toBe(false);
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
  const POR_ROL: [string, Enlace[], string[]][] = [
    [
      "VECINO",
      [SUSCRIPCION],
      ["Panel de Seguridad", "Cobranza", "Reportes", "Administración"],
    ],
    [
      "REFERENTE_MANZANA",
      [SUSCRIPCION],
      ["Panel de Seguridad", "Cobranza", "Reportes", "Administración"],
    ],
    [
      "SEGURIDAD",
      [SUSCRIPCION, SEGURIDAD, REPORTES],
      ["Cobranza", "Administración"],
    ],
    [
      "TESORERO",
      [SUSCRIPCION, COBRANZA],
      ["Panel de Seguridad", "Reportes", "Administración"],
    ],
    [
      "ADMIN",
      [SUSCRIPCION, ADMIN, REPORTES],
      ["Panel de Seguridad", "Cobranza"],
    ],
  ];

  it.each(POR_ROL)(
    "I-327 %s ve en la barra lateral sus accesos con su rótulo, href e ícono de IconoSeccion",
    (rol, esperados, ausentes) => {
      render(<Sidebar userName="Ana" userEmail="ana@x.com" userRole={rol} />);
      const nav = screen.getByRole("navigation", {
        name: "Navegación principal",
      });
      for (const { label, href, icono } of esperados) {
        const enlace = within(nav).getByRole("link", { name: label });
        expect(enlace.getAttribute("href")).toBe(href);
        const svg = enlace.querySelector("svg") as Element;
        const esperado = render(<IconoSeccion nombre={icono} />).container
          .firstElementChild as Element;
        expect(svg.outerHTML).toBe(esperado.outerHTML);
      }
      for (const label of ausentes) {
        expect(within(nav).queryByRole("link", { name: label })).toBeNull();
      }
    },
  );
});
