import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import Loading from "@/app/(dashboard)/loading";

describe("loading del panel", () => {
  it("I-264 el estado de carga tiene un role=status con el texto Cargando…", () => {
    const html = renderToStaticMarkup(createElement(Loading));
    const m = html.match(
      /<([a-z0-9]+)[^>]*role="status"[^>]*>([\s\S]*?)<\/\1>/,
    );
    expect(m).not.toBeNull();
    expect(m![2].replace(/<[^>]*>/g, "").trim()).toBe("Cargando…");
  });

  it("I-265 el texto Cargando… es legible (text-base, text-gray-700) y nada del marcado es sr-only", () => {
    const html = renderToStaticMarkup(createElement(Loading));
    const m = html.match(/<([a-z0-9]+)([^>]*)>\s*Cargando…\s*<\/\1>/);
    expect(m).not.toBeNull();
    const clases = m![2].match(/class="([^"]*)"/)?.[1].split(/\s+/) ?? [];
    expect(clases).toContain("text-base");
    expect(clases).toContain("text-gray-700");
    const todas = [...html.matchAll(/class="([^"]*)"/g)].flatMap((x) =>
      x[1].split(/\s+/),
    );
    expect(todas).not.toContain("sr-only");
  });

  it("I-266 el círculo gira (animate-spin), respeta motion-reduce, usa el azul de la marca y está oculto a lectores", () => {
    const html = renderToStaticMarkup(createElement(Loading));
    const tags = [...html.matchAll(/<[a-z0-9]+\s[^>]*>/g)].map((x) => x[0]);
    const circulo = tags.find((t) => t.includes("animate-spin"));
    expect(circulo).toBeDefined();
    const clases = circulo!.match(/class="([^"]*)"/)?.[1].split(/\s+/) ?? [];
    expect(clases).toContain("animate-spin");
    expect(clases).toContain("motion-reduce:animate-none");
    expect(clases.some((c) => c.endsWith("-brand"))).toBe(true);
    expect(circulo).toContain('aria-hidden="true"');
  });

  it("I-268 el círculo tiene forma de círculo con un lado transparente (h-6, w-6, rounded-full, border-4, border-t-transparent)", () => {
    const html = renderToStaticMarkup(createElement(Loading));
    const tags = [...html.matchAll(/<[a-z0-9]+\s[^>]*>/g)].map((x) => x[0]);
    const circulo = tags.find((t) => t.includes("animate-spin"));
    expect(circulo).toBeDefined();
    const clases = circulo!.match(/class="([^"]*)"/)?.[1].split(/\s+/) ?? [];
    expect(clases).toContain("h-6");
    expect(clases).toContain("w-6");
    expect(clases).toContain("rounded-full");
    expect(clases).toContain("border-4");
    expect(clases).toContain("border-t-transparent");
  });

  it("I-269 el azul de la marca va en el borde del círculo (border-brand), no en el fondo", () => {
    const html = renderToStaticMarkup(createElement(Loading));
    const tags = [...html.matchAll(/<[a-z0-9]+\s[^>]*>/g)].map((x) => x[0]);
    const circulo = tags.find((t) => t.includes("animate-spin"));
    expect(circulo).toBeDefined();
    const clases = circulo!.match(/class="([^"]*)"/)?.[1].split(/\s+/) ?? [];
    expect(clases).toContain("border-brand");
  });

  it("I-267 ninguna clase del estado de carga contiene red- (el rojo es solo para emergencias)", () => {
    const html = renderToStaticMarkup(createElement(Loading));
    const clases = [...html.matchAll(/class="([^"]*)"/g)].flatMap((x) =>
      x[1].split(/\s+/),
    );
    expect(clases.length).toBeGreaterThan(0);
    expect(clases.filter((c) => c.includes("red-"))).toEqual([]);
  });
});
