// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import IconoSeccion, { type IconoNombre } from "@/components/ui/IconoSeccion";

let rol = "VECINO";
vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => ({ user: { id: "u1", role: rol } })),
}));
vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    usuario: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ verificado: true, pruebaHasta: null }),
    },
  },
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

import MasPage from "./page";

afterEach(cleanup);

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

describe("/mas · bloque Tu cuenta", () => {
  it.each(POR_ROL)(
    "I-325 · %s ve sus accesos con su rótulo, href e ícono",
    async (rolSesion, esperados) => {
      rol = rolSesion;
      render(await MasPage());
      const bloque = screen
        .getByRole("heading", { name: "Tu cuenta", hidden: true })
        .closest("section") as HTMLElement;
      const enlaces = within(bloque).getAllByRole("link");
      expect(enlaces).toHaveLength(esperados.length);
      for (const { label, href, icono } of esperados) {
        const enlace = within(bloque).getByRole("link", { name: label });
        expect(enlace.getAttribute("href")).toBe(href);
        const esperado = render(<IconoSeccion nombre={icono} />).container
          .firstElementChild as Element;
        expect(enlace.querySelector("svg")?.outerHTML).toBe(esperado.outerHTML);
      }
    },
  );
});
