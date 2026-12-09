// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const ruta = vi.hoisted(() => ({ actual: "/inicio" }));

vi.mock("next-auth/react", () => ({ signOut: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
  usePathname: () => ruta.actual,
}));
vi.mock("./PushNotificationToggle", () => ({ default: () => null }));

import Sidebar from "./Sidebar";
import { SECCIONES, type Seccion } from "@/lib/secciones";
import IconoSeccion, { type IconoNombre } from "./IconoSeccion";

afterEach(() => {
  cleanup();
  ruta.actual = "/inicio";
});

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

  it.each(POR_ROL)(
    "I-328 %s ve en el grupo 'Tu cuenta' solo sus accesos de cuenta, con rótulo visible y separador",
    (rol, esperados) => {
      render(<Sidebar userName="Ana" userEmail="ana@x.com" userRole={rol} />);
      const grupo = screen.getByRole("group", { name: "Tu cuenta" });
      const enlaces = within(grupo)
        .getAllByRole("link")
        .map((a) => a.textContent);
      expect(enlaces).toHaveLength(esperados.length);
      expect([...enlaces].sort()).toEqual(esperados.map((e) => e.label).sort());

      const id = grupo.getAttribute("aria-labelledby") as string;
      expect(id).toBeTruthy();
      const rotulo = document.getElementById(id) as HTMLElement;
      expect(rotulo.textContent).toBe("Tu cuenta");
      for (const c of ["text-base", "font-semibold", "text-gray-600"]) {
        expect(rotulo.classList.contains(c)).toBe(true);
      }
      expect(rotulo.classList.contains("sr-only")).toBe(false);
      expect(grupo.getAttribute("aria-label")).toBeNull();
      expect(grupo.classList.contains("border-t")).toBe(true);
      expect(grupo.classList.contains("border-gray-200")).toBe(true);
    },
  );

  it.each([
    ["/inicio", "VECINO", "Inicio"],
    ["/mi-suscripcion", "VECINO", "Mi suscripción"],
    ["/seguridad", "SEGURIDAD", "Panel de Seguridad"],
    ["/admin/cobranza", "TESORERO", "Cobranza"],
    ["/reportes", "ADMIN", "Reportes"],
    ["/admin", "ADMIN", "Administración"],
    ["/admin/usuarios", "ADMIN", "Administración"],
  ])(
    "I-329 en %s (%s) el activo '%s' es gris y no tiene clases azules",
    (pathname, rol, label) => {
      ruta.actual = pathname;
      render(<Sidebar userName="Ana" userEmail="ana@x.com" userRole={rol} />);
      const nav = screen.getByRole("navigation", {
        name: "Navegación principal",
      });
      const activos = within(nav)
        .getAllByRole("link")
        .filter((a) => a.getAttribute("aria-current") === "page");
      expect(activos).toHaveLength(1);
      const activo = activos[0];
      expect(activo.textContent).toBe(label);
      for (const c of ["bg-gray-100", "text-gray-900", "border-gray-500"]) {
        expect(activo.classList.contains(c)).toBe(true);
      }
      const icono = activo.querySelector("span") as HTMLElement;
      expect(icono.classList.contains("text-gray-700")).toBe(true);
      for (const el of [activo, icono]) {
        expect(
          [...el.classList].filter((c) => /^(bg|text|border)-blue-/.test(c)),
        ).toEqual([]);
      }
    },
  );
  it("I-336 en /inicio el activo que no es sección tiene border-gray-500 y no border-gray-300", () => {
    ruta.actual = "/inicio";
    render(<Sidebar userName="Ana" userEmail="ana@x.com" userRole="VECINO" />);
    const activo = screen
      .getAllByRole("link")
      .find((a) => a.getAttribute("aria-current") === "page") as HTMLElement;
    expect(activo.classList.contains("border-gray-500")).toBe(true);
    expect(activo.classList.contains("border-gray-300")).toBe(false);
  });
  it("I-334 el rótulo 'Tu cuenta' es text-base y no text-sm", () => {
    render(<Sidebar userName="Ana" userEmail="ana@x.com" userRole="VECINO" />);
    const grupo = screen.getByRole("group", { name: "Tu cuenta" });
    const rotulo = document.getElementById(
      grupo.getAttribute("aria-labelledby") as string,
    ) as HTMLElement;
    expect(rotulo.classList.contains("text-base")).toBe(true);
    expect(rotulo.classList.contains("text-sm")).toBe(false);
  });

  it.each([
    ["ADMIN", ["Inicio", "Mi suscripción", "Administración", "Reportes"]],
    [
      "SEGURIDAD",
      ["Inicio", "Mi suscripción", "Panel de Seguridad", "Reportes"],
    ],
    ["TESORERO", ["Inicio", "Mi suscripción", "Cobranza"]],
  ])(
    "I-330 en /mapa (%s) los íconos inactivos de Inicio y de Tu cuenta son gris oscuro",
    (rol, labels) => {
      ruta.actual = "/mapa";
      render(<Sidebar userName="Ana" userEmail="ana@x.com" userRole={rol} />);
      const nav = screen.getByRole("navigation", {
        name: "Navegación principal",
      });
      for (const label of labels) {
        const enlace = within(nav).getByRole("link", { name: label });
        expect(enlace.getAttribute("aria-current")).toBeNull();
        const icono = enlace.querySelector("span") as HTMLElement;
        expect(icono.classList.contains("text-gray-700")).toBe(true);
        expect(icono.classList.contains("text-gray-500")).toBe(false);
      }
    },
  );
  it("I-335 en /mapa (ADMIN) los enlaces inactivos que no son sección tienen hover:bg-gray-50 y no hover:bg-gray-100", () => {
    ruta.actual = "/mapa";
    render(<Sidebar userName="Ana" userEmail="ana@x.com" userRole="ADMIN" />);
    const nav = screen.getByRole("navigation", {
      name: "Navegación principal",
    });
    for (const label of [
      "Inicio",
      "Mi suscripción",
      "Reportes",
      "Administración",
    ]) {
      const enlace = within(nav).getByRole("link", { name: label });
      expect(enlace.getAttribute("aria-current")).toBeNull();
      expect(enlace.classList.contains("hover:bg-gray-50")).toBe(true);
      expect(enlace.classList.contains("hover:bg-gray-100")).toBe(false);
    }
  });
  it("I-331 el svg del botón Salir tiene w-6 h-6", () => {
    render(<Sidebar userName="Ana" userEmail="ana@x.com" userRole="VECINO" />);
    const salir = screen.getByRole("button", { name: /Salir/ });
    const svg = salir.querySelector("svg") as SVGElement;
    expect(svg.classList.contains("w-6")).toBe(true);
    expect(svg.classList.contains("h-6")).toBe(true);
  });
  it.each([
    ["avisos", "/avisos"],
    ["incidentes", "/incidentes"],
    ["mapa", "/mapa"],
    ["requerimientos", "/requerimientos"],
    ["mascotas", "/mascotas"],
    ["oficios", "/oficios"],
    ["partes", "/partes"],
  ] as [Seccion, string][])(
    "I-333 en %s (%s) el enlace activo lleva el color de su sección y su ícono el texto",
    (seccion, pathname) => {
      ruta.actual = pathname;
      render(
        <Sidebar userName="Ana" userEmail="ana@x.com" userRole="VECINO" />,
      );
      const nav = screen.getByRole("navigation", {
        name: "Navegación principal",
      });
      const activos = within(nav)
        .getAllByRole("link")
        .filter((a) => a.getAttribute("aria-current") === "page");
      expect(activos).toHaveLength(1);
      const activo = activos[0];
      expect(activo.getAttribute("href")).toBe(SECCIONES[seccion].href);
      for (const c of SECCIONES[seccion].activo.split(" ")) {
        expect(activo.classList.contains(c)).toBe(true);
      }
      const icono = activo.querySelector("span") as HTMLElement;
      for (const c of SECCIONES[seccion].texto.split(" ")) {
        expect(icono.classList.contains(c)).toBe(true);
      }
    },
  );
});
