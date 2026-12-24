import { readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getToken = vi.hoisted(() => vi.fn());
vi.mock("next-auth/jwt", () => ({ getToken }));
const findUnique = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma/client", () => ({
  prisma: { usuario: { findUnique } },
}));

import { config, proxy } from "./proxy";

describe("proxy", () => {
  beforeEach(() => {
    getToken.mockReset();
    findUnique.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("U-15 · /clima sin token redirige a /login con callbackUrl", async () => {
    getToken.mockResolvedValue(null);

    const res = await proxy(new NextRequest("http://localhost:3000/clima"));

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/login?callbackUrl=%2Fclima",
    );
  });

  it("U-17 · /clima con token pasa sin redirigir", async () => {
    getToken.mockResolvedValue({ sub: "u1" });

    const res = await proxy(new NextRequest("http://localhost:3000/clima"));

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it('U-16 · el matcher incluye "/clima/:path*"', () => {
    expect(config.matcher).toContain("/clima/:path*");
  });

  it("U-18 · sin token, /inicio y /inicio/algo redirigen a /login con callbackUrl", async () => {
    getToken.mockResolvedValue(null);

    const a = await proxy(new NextRequest("http://localhost:3000/inicio"));
    expect(a.status).toBe(307);
    expect(a.headers.get("location")).toBe(
      "http://localhost:3000/login?callbackUrl=%2Finicio",
    );

    const b = await proxy(new NextRequest("http://localhost:3000/inicio/algo"));
    expect(b.status).toBe(307);
    expect(b.headers.get("location")).toBe(
      "http://localhost:3000/login?callbackUrl=%2Finicio%2Falgo",
    );
  });

  it("U-19 · /login con token redirige a /inicio", async () => {
    getToken.mockResolvedValue({ sub: "u1" });

    const res = await proxy(new NextRequest("http://localhost:3000/login"));

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/inicio");
  });

  it("U-20 · las 12 rutas ya protegidas siguen protegidas y en el matcher", async () => {
    const rutas = [
      "/inicio",
      "/mapa",
      "/incidentes",
      "/panico",
      "/requerimientos",
      "/mascotas",
      "/seguridad",
      "/partes",
      "/oficios",
      "/avisos",
      "/mas",
      "/admin",
    ];
    getToken.mockResolvedValue(null);

    for (const ruta of rutas) {
      const res = await proxy(new NextRequest(`http://localhost:3000${ruta}`));
      expect(res.status, ruta).toBe(307);
      expect(new URL(res.headers.get("location")!).pathname, ruta).toBe(
        "/login",
      );
      expect(config.matcher, ruta).toContain(`${ruta}/:path*`);
    }
  });

  it("I-191 · /admin/encuesta sin token redirige a /login", async () => {
    getToken.mockResolvedValue(null);

    const res = await proxy(
      new NextRequest("http://localhost:3000/admin/encuesta"),
    );

    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/login");
  });

  it("U-46 · /wrapped/2026 sin token no redirige a /login (es pública)", async () => {
    getToken.mockResolvedValue(null);

    const res = await proxy(
      new NextRequest("http://localhost:3000/wrapped/2026"),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("U-21 · /login sin token pasa sin redirigir", async () => {
    getToken.mockResolvedValue(null);

    const res = await proxy(new NextRequest("http://localhost:3000/login"));

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("U-22 · el matcher incluye /login", () => {
    expect(config.matcher).toContain("/login");
  });

  it("I-461 · una cuenta desaprobada en /mapa va a /cuenta-no-aprobada, consultando la cuenta del token", async () => {
    getToken.mockResolvedValue({ id: "23" });
    findUnique.mockResolvedValue({ verificado: false });

    const res = await proxy(new NextRequest("http://localhost:3000/mapa?x=1"));

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/cuenta-no-aprobada",
    );
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 23 } }),
    );
  });

  it("I-462 · con la prueba que vence justo ahora va a /prueba-finalizada; 1 ms después todavía pasa", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-23T12:00:00.000Z") });
    getToken.mockResolvedValue({ id: "23" });
    const casos = [
      {
        caso: "justo ahora",
        pruebaHasta: new Date("2026-12-23T12:00:00.000Z"),
        status: 307,
        location: "http://localhost:3000/prueba-finalizada",
      },
      {
        caso: "1 ms después",
        pruebaHasta: new Date("2026-12-23T12:00:00.001Z"),
        status: 200,
        location: null,
      },
    ];

    for (const { caso, pruebaHasta, status, location } of casos) {
      findUnique.mockResolvedValue({ verificado: true, pruebaHasta });

      const res = await proxy(
        new NextRequest("http://localhost:3000/mapa?x=1"),
      );

      expect(res.status, caso).toBe(status);
      expect(res.headers.get("location"), caso).toBe(location);
    }
  });

  it("I-464 · cada sección del dashboard, sin sesión, va a /login con su callbackUrl y está en el matcher", async () => {
    const dashboard = new URL("./app/(dashboard)/", import.meta.url);
    const secciones = readdirSync(dashboard, { withFileTypes: true })
      .filter(
        (entrada) =>
          entrada.isDirectory() &&
          readdirSync(new URL(`${entrada.name}/`, dashboard), {
            recursive: true,
            encoding: "utf8",
          }).some((archivo) => archivo.endsWith("page.tsx")),
      )
      .map((entrada) => entrada.name);
    expect(secciones).toEqual(
      expect.arrayContaining(["reportes", "mi-suscripcion"]),
    );
    getToken.mockResolvedValue(null);

    for (const seccion of secciones) {
      const res = await proxy(
        new NextRequest(`http://localhost:3000/${seccion}`),
      );

      expect(res.status, seccion).toBe(307);
      expect(res.headers.get("location"), seccion).toBe(
        `http://localhost:3000/login?callbackUrl=%2F${seccion}`,
      );
      expect(config.matcher, seccion).toContain(`/${seccion}/:path*`);
    }
  });

  it("I-465 · si falla la consulta de la cuenta, pasa sin redirigir y lo registra", async () => {
    getToken.mockResolvedValue({ id: "23" });
    const fallo = new Error("base caída");
    findUnique.mockRejectedValue(fallo);
    const registro = vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await proxy(new NextRequest("http://localhost:3000/mapa"));

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
    expect(registro).toHaveBeenCalledWith(expect.any(String), fallo);
  });
});
