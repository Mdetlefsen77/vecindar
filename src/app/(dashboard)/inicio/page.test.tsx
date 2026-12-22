// @vitest-environment jsdom
import { use } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { respuestas, cartel } = vi.hoisted(() => ({
  respuestas: new Set<string>(),
  cartel: { suspendido: false },
}));

vi.mock("@/lib/auth", () => ({
  auth: vi.fn().mockResolvedValue({
    user: { id: "7", name: "Ana Vecina", role: "VECINO" },
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("@/components/clima/TarjetaClima", () => ({
  TarjetaClima: () => <p>MARCA-TARJETA</p>,
}));
vi.mock("@/components/clima/AlertaSmn", () => ({
  AlertaSmn: () => {
    if (cartel.suspendido) use(new Promise(() => {}));
    return <p>MARCA-CARTEL</p>;
  },
}));
vi.mock("@/components/crecimiento/InvitarVecino", () => ({
  default: () => null,
}));
vi.mock("@/lib/crecimiento/invitaciones", () => ({
  obtenerOCrearCodigo: vi.fn().mockResolvedValue("ABC123"),
}));
vi.mock("@/lib/crecimiento/beneficiosServer", () => ({
  invitacionesConPrimerPago: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/lib/prisma/client", () => {
  const lista = () => ({
    findUnique: vi.fn().mockResolvedValue(null),
    findFirst: vi.fn().mockResolvedValue(null),
    findMany: vi.fn().mockResolvedValue([]),
    count: vi.fn().mockResolvedValue(0),
  });
  return {
    prisma: {
      usuario: lista(),
      incidente: lista(),
      requerimiento: lista(),
      mascotaPerdida: lista(),
      parteTurno: lista(),
      oficio: lista(),
      promoOficio: lista(),
      aviso: lista(),
      alertaPanico: lista(),
      respuestaEncuesta: {
        findFirst: vi.fn(
          async ({
            where,
          }: {
            where: { usuarioId?: number; ronda?: string };
          }) =>
            [...respuestas].some((clave) => {
              const [usuarioId, ronda] = clave.split(":");
              return (
                (where.usuarioId === undefined ||
                  String(where.usuarioId) === usuarioId) &&
                (where.ronda === undefined || where.ronda === ronda)
              );
            })
              ? { id: 1 }
              : null,
        ),
      },
    },
  };
});

import InicioPage from "@/app/(dashboard)/inicio/page";
import { prisma } from "@/lib/prisma/client";

const TEXTO = "¿Nos contás cómo te va con la app?";
const DIA = 24 * 3_600_000;

function cuentaCreada(
  createdAt: Date,
  encuestaPospuestaEn: Date | null = null,
) {
  vi.mocked(prisma.usuario.findUnique).mockResolvedValue({
    createdAt,
    encuestaPospuestaEn,
    vistasSecciones: [],
    suscripcion: null,
  } as never);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-20T15:00:00Z"));
  respuestas.clear();
  cuentaCreada(new Date(Date.now() - 365 * DIA));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("/inicio · tarjeta de la encuesta", () => {
  it("I-154 se ve si no respondió la ronda actual y no si ya la respondió", async () => {
    expect(renderToStaticMarkup(await InicioPage())).toContain(TEXTO);

    respuestas.add("7:2026-T4");
    expect(renderToStaticMarkup(await InicioPage())).not.toContain(TEXTO);

    respuestas.clear();
    respuestas.add("7:2026-T3");
    expect(renderToStaticMarkup(await InicioPage())).toContain(TEXTO);
  });

  it("I-158 se ve si respondió otro vecino y no el de la sesión", async () => {
    respuestas.add("8:2026-T4");
    expect(renderToStaticMarkup(await InicioPage())).toContain(TEXTO);
  });

  it("I-169 no se ve si la cuenta tiene 14 días menos 1 ms", async () => {
    cuentaCreada(new Date(Date.now() - 14 * DIA + 1));
    expect(renderToStaticMarkup(await InicioPage())).not.toContain(TEXTO);
  });

  it("I-170 se ve si la cuenta tiene 14 días justos", async () => {
    cuentaCreada(new Date(Date.now() - 14 * DIA));
    expect(renderToStaticMarkup(await InicioPage())).toContain(TEXTO);
  });

  it("I-176 no se ve si se pospuso hace 7 días menos 1 ms", async () => {
    cuentaCreada(
      new Date(Date.now() - 365 * DIA),
      new Date(Date.now() - 7 * DIA + 1),
    );
    expect(renderToStaticMarkup(await InicioPage())).not.toContain(TEXTO);
  });

  it("I-177 se ve si se pospuso hace 7 días justos", async () => {
    cuentaCreada(
      new Date(Date.now() - 365 * DIA),
      new Date(Date.now() - 7 * DIA),
    );
    expect(renderToStaticMarkup(await InicioPage())).toContain(TEXTO);
  });

  it("I-178 pospuesta en una ronda, no se ve a los 4 días y sí a los 7 al cambiar de ronda", async () => {
    cuentaCreada(
      new Date("2026-01-01T12:00:00-03:00"),
      new Date("2026-12-28T12:00:00-03:00"),
    );
    vi.setSystemTime(new Date("2027-01-01T12:00:00-03:00"));
    expect(renderToStaticMarkup(await InicioPage())).not.toContain(TEXTO);

    vi.setSystemTime(new Date("2027-01-04T13:00:00-03:00"));
    expect(renderToStaticMarkup(await InicioPage())).toContain(TEXTO);
  });

  it("I-179 se ve si la única respuesta es de otra ronda", async () => {
    respuestas.add("7:2026-T3");
    expect(renderToStaticMarkup(await InicioPage())).toContain(TEXTO);
  });

  it("I-180 no se ve si el usuario de la sesión ya no existe", async () => {
    vi.mocked(prisma.usuario.findUnique).mockResolvedValue(null);
    expect(renderToStaticMarkup(await InicioPage())).not.toContain(TEXTO);
  });
});

describe("/inicio · título", () => {
  it('I-224 hay un h1 "¡Hola, Ana!" sr-only sm:not-sr-only y ningún ancestro hidden', async () => {
    const cont = document.createElement("div");
    cont.innerHTML = renderToStaticMarkup(await InicioPage());

    const h1 = [...cont.querySelectorAll("h1")].find(
      (el) => el.textContent === "¡Hola, Ana!",
    );
    expect(h1).toBeDefined();
    expect(h1!.classList.contains("sr-only")).toBe(true);
    expect(h1!.classList.contains("sm:not-sr-only")).toBe(true);
    for (let a = h1!.parentElement; a; a = a.parentElement) {
      expect(a.classList.contains("hidden")).toBe(false);
    }
  });

  it('I-233 el propio h1 "¡Hola, Ana!" no tiene la clase hidden', async () => {
    const cont = document.createElement("div");
    cont.innerHTML = renderToStaticMarkup(await InicioPage());

    const h1 = [...cont.querySelectorAll("h1")].find(
      (el) => el.textContent === "¡Hola, Ana!",
    );
    expect(h1).toBeDefined();
    expect(h1!.classList.contains("hidden")).toBe(false);
  });
});

describe("/inicio · SOS", () => {
  it("I-227 el enlace del SOS tiene focus-visible:ring-red-700 y no ring-red-300", async () => {
    const cont = document.createElement("div");
    cont.innerHTML = renderToStaticMarkup(await InicioPage());

    const sos = Array.from(cont.querySelectorAll('a[href="/panico"]')).find(
      (a) => a.textContent?.includes("Botón de pánico"),
    );
    expect(sos).toBeDefined();
    expect(sos!.classList.contains("focus-visible:ring-red-700")).toBe(true);
    expect(sos!.classList.contains("focus-visible:ring-red-300")).toBe(false);
  });
});

describe("/inicio · textos chicos", () => {
  it("I-230 la fecha del saludo (el p tras el h1) tiene text-sm y no text-xs", async () => {
    const cont = document.createElement("div");
    cont.innerHTML = renderToStaticMarkup(await InicioPage());

    const h1 = cont.querySelector("h1");
    expect(h1).not.toBeNull();
    const fecha = h1!.nextElementSibling;
    expect(fecha?.tagName).toBe("P");
    expect(fecha!.classList.contains("text-sm")).toBe(true);
    expect(fecha!.classList.contains("text-xs")).toBe(false);
  });

  it("I-232 la fecha del saludo (el p tras el h1) tiene hidden y sm:block, así sigue oculta en el móvil", async () => {
    const cont = document.createElement("div");
    cont.innerHTML = renderToStaticMarkup(await InicioPage());

    const h1 = cont.querySelector("h1");
    expect(h1).not.toBeNull();
    const fecha = h1!.nextElementSibling;
    expect(fecha?.tagName).toBe("P");
    expect(fecha!.classList.contains("hidden")).toBe(true);
    expect(fecha!.classList.contains("sm:block")).toBe(true);
  });

  it("I-231 sin avisos activos, 'Sin avisos por ahora' tiene text-gray-700 y no text-gray-500", async () => {
    const cont = document.createElement("div");
    cont.innerHTML = renderToStaticMarkup(await InicioPage());

    const vacio = Array.from(cont.querySelectorAll("p")).find((p) =>
      p.textContent?.includes("Sin avisos por ahora"),
    );
    expect(vacio).toBeDefined();
    expect(vacio!.classList.contains("text-gray-700")).toBe(true);
    expect(vacio!.classList.contains("text-gray-500")).toBe(false);
  });
});

describe("/inicio · cartel del SMN", () => {
  it("I-410 con un incidente activo el orden es incidente, cartel, tarjeta y SOS", async () => {
    vi.mocked(prisma.incidente.count).mockResolvedValue(1);
    vi.mocked(prisma.incidente.findFirst).mockResolvedValue({
      id: 5,
      tipo: "ROBO",
      ubicacionText: "Calle 1",
      createdAt: new Date(),
      lote: null,
    } as never);
    const html = renderToStaticMarkup(await InicioPage());
    const orden = [
      "Incidente activo: Robo",
      "MARCA-CARTEL",
      "MARCA-TARJETA",
      "Botón de pánico",
    ].map((t) => html.indexOf(t));
    expect(orden.every((i) => i >= 0)).toBe(true);
    expect(orden).toEqual([...orden].sort((a, b) => a - b));
  });

  it("I-412 con el cartel suspendido para siempre /inicio muestra el SOS y la tarjeta del clima", async () => {
    cartel.suspendido = true;
    try {
      const html = renderToStaticMarkup(await InicioPage());
      expect(html).toContain("Botón de pánico");
      expect(html).toContain("MARCA-TARJETA");
      expect(html).not.toContain("MARCA-CARTEL");
    } finally {
      cartel.suspendido = false;
    }
  });
});
