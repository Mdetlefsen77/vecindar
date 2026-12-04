import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "globals.css"), "utf8");

// Devuelve el texto de cada bloque `@layer <nombre> { … }` de primer nivel
// y el CSS que queda fuera de toda `@layer`.
function separarCapas(texto: string) {
  const capas: string[] = [];
  let fuera = "";
  let i = 0;
  while (i < texto.length) {
    const inicio = texto.indexOf("@layer", i);
    if (inicio === -1) {
      fuera += texto.slice(i);
      break;
    }
    const abre = texto.indexOf("{", inicio);
    const punto = texto.indexOf(";", inicio);
    if (punto !== -1 && punto < abre) {
      fuera += texto.slice(i, punto + 1);
      i = punto + 1;
      continue;
    }
    fuera += texto.slice(i, inicio);
    let nivel = 1;
    let j = abre + 1;
    while (j < texto.length && nivel > 0) {
      if (texto[j] === "{") nivel++;
      else if (texto[j] === "}") nivel--;
      j++;
    }
    capas.push(texto.slice(abre + 1, j - 1));
    i = j;
  }
  return { capas, fuera };
}

describe("globals.css", () => {
  it("I-246 el placeholder está en @layer base con gray-500 y no queda ninguno fuera de la capa", () => {
    const { capas, fuera } = separarCapas(css);
    const regla =
      /input::placeholder,\s*textarea::placeholder\s*\{[^}]*color:\s*var\(--color-gray-500\)/;

    expect(capas.some((c) => regla.test(c))).toBe(true);
    expect(fuera).not.toMatch(/::placeholder/);
    expect(fuera).not.toMatch(/#9ca3af/i);
  });
});
