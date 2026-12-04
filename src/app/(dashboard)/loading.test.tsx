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
});
