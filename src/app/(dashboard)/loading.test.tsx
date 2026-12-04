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
});
