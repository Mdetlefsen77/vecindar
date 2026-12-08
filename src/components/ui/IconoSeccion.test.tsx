// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import IconoSeccion, { type IconoNombre } from "./IconoSeccion";

const NOMBRES: Record<IconoNombre, true> = {
  inicio: true,
  avisos: true,
  incidentes: true,
  requerimientos: true,
  mascotas: true,
  oficios: true,
  mapa: true,
  partes: true,
  sos: true,
  mas: true,
  suscripcion: true,
  admin: true,
  seguridad: true,
  cobranza: true,
  reportes: true,
};
const LISTA = Object.keys(NOMBRES) as IconoNombre[];

describe("IconoSeccion", () => {
  it("U-102 · cada nombre dibuja un svg distinto", () => {
    const dibujos = LISTA.map(
      (nombre) => render(<IconoSeccion nombre={nombre} />).container.innerHTML,
    );
    expect(new Set(dibujos).size).toBe(LISTA.length);
  });
});
