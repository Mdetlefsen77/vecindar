import { readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";

// El helper de matcher de Next necesita este global antes de sus imports.
await vi.hoisted(async () => {
  const { AsyncLocalStorage } = await import("node:async_hooks");
  Object.assign(globalThis, { AsyncLocalStorage });
});

const getToken = vi.hoisted(() => vi.fn());
vi.mock("next-auth/jwt", () => ({ getToken }));
const findUnique = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma/client", () => ({
  prisma: { usuario: { findUnique } },
}));

import { config, proxy } from "./proxy";

// Las carpetas de primer nivel del dashboard que tienen alguna page.tsx.
function seccionesDelDashboard() {
  const dashboard = new URL("./app/(dashboard)/", import.meta.url);
  return readdirSync(dashboard, { withFileTypes: true })
    .filter(
      (entrada) =>
        entrada.isDirectory() &&
        readdirSync(new URL(`${entrada.name}/`, dashboard), {
          recursive: true,
          encoding: "utf8",
        }).some((archivo) => archivo.endsWith("page.tsx")),
    )
    .map((entrada) => entrada.name);
}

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
    const secciones = seccionesDelDashboard();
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

  it("I-463 · una cuenta desaprobada y con la prueba vencida va a /cuenta-no-aprobada", async () => {
    getToken.mockResolvedValue({ id: "23" });
    findUnique.mockResolvedValue({
      verificado: false,
      pruebaHasta: new Date("2000-01-01T00:00:00.000Z"),
    });

    const res = await proxy(new NextRequest("http://localhost:3000/mapa"));

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/cuenta-no-aprobada",
    );
  });

  it("I-466 · cada sección del dashboard, en su raíz y en una subruta, corta a la cuenta desaprobada o vencida", async () => {
    getToken.mockResolvedValue({ id: "23" });
    const cuentas = [
      {
        cuenta: { verificado: false, pruebaHasta: null },
        destino: "http://localhost:3000/cuenta-no-aprobada",
      },
      {
        cuenta: {
          verificado: true,
          pruebaHasta: new Date("2000-01-01T00:00:00.000Z"),
        },
        destino: "http://localhost:3000/prueba-finalizada",
      },
    ];

    for (const seccion of seccionesDelDashboard()) {
      for (const ruta of [`/${seccion}`, `/${seccion}/algo`]) {
        for (const { cuenta, destino } of cuentas) {
          findUnique.mockResolvedValue(cuenta);

          const res = await proxy(
            new NextRequest(`http://localhost:3000${ruta}`),
          );

          expect(res.status, ruta).toBe(307);
          expect(res.headers.get("location"), ruta).toBe(destino);
        }
      }
    }
  });

  it("I-467 · una cuenta aprobada sin pruebaHasta y una que ya no existe pasan sin registrar errores", async () => {
    getToken.mockResolvedValue({ id: "23" });
    const registro = vi.spyOn(console, "error");
    const casos = [
      {
        caso: "sin pruebaHasta",
        cuenta: { verificado: true, pruebaHasta: null },
      },
      { caso: "ya no existe", cuenta: null },
    ];

    for (const { caso, cuenta } of casos) {
      findUnique.mockResolvedValue(cuenta);

      const res = await proxy(new NextRequest("http://localhost:3000/mapa"));

      expect(res.status, caso).toBe(200);
      expect(res.headers.get("location"), caso).toBeNull();
      expect(registro, caso).not.toHaveBeenCalled();
    }
  });

  it("I-468 · sin sesión, en /login y en una página pública responde como antes y no consulta la cuenta", async () => {
    findUnique.mockResolvedValue({ verificado: false });
    const casos = [
      {
        caso: "sin sesión en /mapa",
        token: null,
        ruta: "/mapa",
        status: 307,
        location: "http://localhost:3000/login?callbackUrl=%2Fmapa",
      },
      {
        caso: "con sesión en /login",
        token: { id: "23" },
        ruta: "/login",
        status: 307,
        location: "http://localhost:3000/inicio",
      },
      {
        caso: "con sesión en /wrapped/2026",
        token: { id: "23" },
        ruta: "/wrapped/2026",
        status: 200,
        location: null,
      },
    ];

    for (const { caso, token, ruta, status, location } of casos) {
      getToken.mockResolvedValue(token);

      const res = await proxy(new NextRequest(`http://localhost:3000${ruta}`));

      expect(res.status, caso).toBe(status);
      expect(res.headers.get("location"), caso).toBe(location);
      expect(findUnique, caso).not.toHaveBeenCalled();
    }
  });

  it("I-469 · el matcher no incluye las páginas a las que se manda la cuenta cortada", () => {
    for (const ruta of ["/cuenta-no-aprobada", "/prueba-finalizada"]) {
      expect(
        config.matcher.filter((entrada) => entrada.startsWith(ruta)),
        ruta,
      ).toEqual([]);
    }
  });

  it("I-471 · el matcher reconoce las variantes .rsc y .segments de cada sección del dashboard", () => {
    const coincide = (url: string) =>
      unstable_doesMiddlewareMatch({ config, url });
    const secciones = seccionesDelDashboard();
    expect(secciones).toEqual(
      expect.arrayContaining(["reportes", "mi-suscripcion"]),
    );

    for (const seccion of secciones) {
      for (const url of [
        `/${seccion}.rsc`,
        `/${seccion}.segments/_full.segment.rsc`,
      ]) {
        expect(coincide(url), url).toBe(true);
      }
    }
    for (const url of ["/mapas", "/cuenta-no-aprobada.rsc"]) {
      expect(coincide(url), url).toBe(false);
    }
  });

  it("I-477 · las variantes .segments de una ruta protegida se cortan como la ruta", async () => {
    const segmento = "http://localhost:3000/mapa.segments/_full.segment";
    getToken.mockResolvedValue(null);

    for (const url of [segmento, `${segmento}.rsc`]) {
      const res = await proxy(new NextRequest(url));

      expect(res.status, url).toBe(307);
      expect(res.headers.get("location"), url).toBe(
        "http://localhost:3000/login?callbackUrl=%2Fmapa",
      );
    }

    getToken.mockResolvedValue({ id: "23" });
    const cuentas = [
      {
        cuenta: { verificado: false, pruebaHasta: null },
        destino: "http://localhost:3000/cuenta-no-aprobada",
      },
      {
        cuenta: {
          verificado: true,
          pruebaHasta: new Date("2000-01-01T00:00:00.000Z"),
        },
        destino: "http://localhost:3000/prueba-finalizada",
      },
    ];

    for (const { cuenta, destino } of cuentas) {
      findUnique.mockResolvedValue(cuenta);

      const res = await proxy(new NextRequest(segmento));

      expect(res.status, destino).toBe(307);
      expect(res.headers.get("location"), destino).toBe(destino);
    }
  });

  it.each([
    { id: "I-478", ruta: "/mapa.segments/a", callbackUrl: "%2Fmapa" },
    {
      id: "I-478",
      ruta: "/incidentes/5.segments/_full.segment",
      callbackUrl: "%2Fincidentes%2F5",
    },
    {
      id: "I-478",
      ruta: "/mapa.segments/a.segments/b",
      callbackUrl: "%2Fmapa",
    },
    { id: "I-481", ruta: "/mapa.segments/", callbackUrl: "%2Fmapa" },
    {
      id: "I-481",
      ruta: "/mapa.segments/!KGRhc2hib2FyZCk/mapa.segment",
      callbackUrl: "%2Fmapa",
    },
  ])(
    "$id · sin sesión, $ruta se corta como la página",
    async ({ ruta, callbackUrl }) => {
      getToken.mockResolvedValue(null);

      const res = await proxy(new NextRequest(`http://localhost:3000${ruta}`));

      expect(res.status, `[${ruta}]`).toBe(307);
      expect(res.headers.get("location"), `[${ruta}]`).toBe(
        `http://localhost:3000/login?callbackUrl=${callbackUrl}`,
      );
    },
  );

  it.each([
    ["I-478", "/mapas.segments/a"],
    ["I-478", "/map.segments/a"],
    ["I-478", "/mapa.segment/a"],
    ["I-478", "/mapa.segmentsx/a"],
    ["I-478", "/mapa-segments/a"],
    ["I-478", "/x/mapa.segments/a"],
    ["I-481", "/mapa.SEGMENTS/a"],
  ])("%s · sin sesión, %s no es una ruta protegida y pasa", async (_, ruta) => {
    getToken.mockResolvedValue(null);

    const res = await proxy(new NextRequest(`http://localhost:3000${ruta}`));

    expect(res.status, `[${ruta}]`).toBe(200);
    expect(res.headers.get("location"), `[${ruta}]`).toBeNull();
  });
});
