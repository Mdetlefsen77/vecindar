import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));
vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    usuario: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ verificado: true, pruebaHasta: null }),
    },
    incidente: { findUnique: vi.fn() },
    configSLA: { findMany: vi.fn() },
  },
}));
vi.mock("@/lib/notificaciones-externas/compartir", () => ({
  obtenerCompartido: vi.fn(),
}));

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma/client";
import { obtenerCompartido } from "@/lib/notificaciones-externas/compartir";
import DetalleIncidentePage from "@/app/(dashboard)/incidentes/[id]/page";

const BOTON = "Compartir en el grupo";
const AVISO = "Ya se compartió en WhatsApp";

function incidente(estado: string) {
  return {
    id: 7,
    tipo: "ROBO",
    estado,
    prioridad: "CRITICO",
    descripcion: "Se llevaron una bici",
    ubicacionText: null,
    latitud: null,
    longitud: null,
    imagenes: [],
    visibleVecinos: true,
    fechaHora: new Date("2026-11-01T12:00:00Z"),
    reportadoPor: { nombre: "Ana", apellido: "Paz", lote: null },
    lote: null,
    comentarios: [],
  };
}

async function render(estado: string, compartido = false) {
  vi.mocked(prisma.incidente.findUnique).mockResolvedValue(
    incidente(estado) as never,
  );
  vi.mocked(obtenerCompartido).mockResolvedValue(
    compartido
      ? ({
          publicadaPorNombre: "Luis",
          creadaAt: new Date("2026-11-02T12:00:00Z"),
        } as never)
      : null,
  );
  return renderToStaticMarkup(
    await DetalleIncidentePage({ params: Promise.resolve({ id: "7" }) }),
  );
}

describe("/incidentes/[id] · compartir", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: { id: "u1", role: "ADMIN" },
    } as never);
    vi.mocked(prisma.configSLA.findMany).mockResolvedValue([] as never);
  });

  it("I-143 un incidente RESUELTO no ofrece compartir", async () => {
    const html = await render("RESUELTO");
    expect(html).toContain("Se llevaron una bici");
    expect(html).not.toContain(BOTON);
  });

  it("I-143 un incidente FALSA_ALARMA no ofrece compartir", async () => {
    const html = await render("FALSA_ALARMA");
    expect(html).not.toContain(BOTON);
  });

  it("I-143 un incidente RESUELTO ya compartido no muestra botón ni aviso", async () => {
    const html = await render("RESUELTO", true);
    expect(html).not.toContain(BOTON);
    expect(html).not.toContain(AVISO);
  });

  it("I-143 un incidente ACTIVO ofrece compartir", async () => {
    const html = await render("ACTIVO");
    expect(html).toContain(BOTON);
  });
});

describe("/incidentes/[id] · comentarios", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth).mockResolvedValue({
      user: { id: "u1", role: "ADMIN" },
    } as never);
    vi.mocked(prisma.configSLA.findMany).mockResolvedValue([] as never);
    vi.mocked(obtenerCompartido).mockResolvedValue(null);
  });

  it("I-303 muestra los comentarios con autor, fecha y texto, del más viejo al más nuevo", async () => {
    vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
      ...incidente("ACTIVO"),
      comentarios: [
        {
          id: 1,
          texto: "Primero vi una moto",
          createdAt: new Date("2026-12-05T12:00:00Z"),
          usuario: {
            id: "u2",
            nombre: "Luis",
            apellido: "Gómez",
            rol: "VECINO",
          },
        },
        {
          id: 2,
          texto: "Después se fue",
          createdAt: new Date("2026-12-06T12:00:00Z"),
          usuario: {
            id: "u3",
            nombre: "Marta",
            apellido: "Ruiz",
            rol: "VECINO",
          },
        },
      ],
    } as never);
    const html = renderToStaticMarkup(
      await DetalleIncidentePage({ params: Promise.resolve({ id: "7" }) }),
    );
    expect(html).toContain("Comentarios (2)");
    expect(html).toContain("Luis Gómez");
    expect(html).toContain("5 dic");
    expect(html).toContain("Primero vi una moto");
    expect(html).toContain("Marta Ruiz");
    expect(html).toContain("Después se fue");
    expect(html.indexOf("Primero vi una moto")).toBeLessThan(
      html.indexOf("Después se fue"),
    );
    const args = vi.mocked(prisma.incidente.findUnique).mock.calls[0][0] as {
      include: { comentarios: { orderBy: unknown } };
    };
    expect(args.include.comentarios.orderBy).toEqual({ createdAt: "asc" });
  });

  it("I-304 un incidente sin comentarios muestra el contador en cero y el texto de lista vacía", async () => {
    const html = await render("ACTIVO");
    expect(html).toContain("Comentarios (0)");
    expect(html).toContain("Aún no hay comentarios.");
  });

  it.each([
    { rol: "ADMIN", etiqueta: "Admin", fondo: "bg-blue-50" },
    { rol: "SEGURIDAD", etiqueta: "Seguridad", fondo: "bg-blue-50" },
    { rol: "VECINO", etiqueta: null, fondo: "bg-gray-50" },
  ])(
    "I-305 el comentario de $rol va con $fondo y la etiqueta $etiqueta",
    async ({ rol, etiqueta, fondo }) => {
      vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
        ...incidente("ACTIVO"),
        comentarios: [
          {
            id: 1,
            texto: "Texto del comentario",
            createdAt: new Date("2026-12-05T12:00:00Z"),
            usuario: { id: "u2", nombre: "Luis", apellido: "Gómez", rol },
          },
        ],
      } as never);
      const html = renderToStaticMarkup(
        await DetalleIncidentePage({ params: Promise.resolve({ id: "7" }) }),
      );
      const li = html.slice(html.indexOf("<li "), html.indexOf("</li>"));
      expect(li).toContain("Texto del comentario");
      expect(li).toContain(fondo);
      for (const otra of ["Admin", "Seguridad"]) {
        if (otra === etiqueta) expect(li).toContain(`>${otra}</span>`);
        else expect(li).not.toContain(`>${otra}</span>`);
      }
    },
  );

  it.each([{ rol: "REFERENTE_MANZANA" }, { rol: "TESORERO" }])(
    "I-317 (regresión) el comentario de $rol va con bg-gray-50 y sin etiqueta",
    async ({ rol }) => {
      vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
        ...incidente("ACTIVO"),
        comentarios: [
          {
            id: 1,
            texto: "Texto del comentario",
            createdAt: new Date("2026-12-05T12:00:00Z"),
            usuario: { id: "u2", nombre: "Luis", apellido: "Gómez", rol },
          },
        ],
      } as never);
      const html = renderToStaticMarkup(
        await DetalleIncidentePage({ params: Promise.resolve({ id: "7" }) }),
      );
      const li = html.slice(html.indexOf("<li "), html.indexOf("</li>"));
      expect(li).toContain("Texto del comentario");
      expect(li).toContain("bg-gray-50");
      expect(li).not.toContain("bg-blue-50");
      expect(li).not.toContain(">Admin</span>");
      expect(li).not.toContain(">Seguridad</span>");
    },
  );

  it("I-307 el detalle del incidente 7 muestra el formulario de comentar", async () => {
    const html = await render("ACTIVO");
    expect(html).toContain('aria-label="Escribí un comentario"');
    expect(html).toContain("Comentar</button>");
  });
  it("I-309 (regresión) un VECINO no abre un incidente oculto ni ve sus comentarios", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "u9", role: "VECINO" },
    } as never);
    vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
      ...incidente("ACTIVO"),
      visibleVecinos: false,
      comentarios: [
        {
          id: 1,
          texto: "dato privado",
          createdAt: new Date("2026-12-05T12:00:00Z"),
          usuario: {
            id: "u2",
            nombre: "Luis",
            apellido: "Gómez",
            rol: "ADMIN",
          },
        },
      ],
    } as never);
    await expect(
      DetalleIncidentePage({ params: Promise.resolve({ id: "7" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
