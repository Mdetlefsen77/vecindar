import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/actividad", () => ({ registrarActividad: vi.fn() }));
vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    usuario: { findUnique: vi.fn() },
    incidente: { findUnique: vi.fn() },
    comentarioIncidente: { create: vi.fn() },
  },
}));

vi.mock("@/lib/push/enviarPush", () => ({ enviarPushUsuario: vi.fn() }));

import { NextRequest } from "next/server";
import { enviarPushUsuario } from "@/lib/push/enviarPush";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma/client";
import { POST } from "@/app/api/incidentes/[id]/comentarios/route";

function pedido(body: unknown) {
  return new NextRequest("http://localhost/api/incidentes/7/comentarios", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

const params = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({
    user: { id: "42", name: "Ana", email: "ana@x.com", role: "VECINO" },
  } as never);
  vi.mocked(prisma.usuario.findUnique).mockResolvedValue({
    verificado: true,
    pruebaHasta: null,
  } as never);
  vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
    id: 7,
    visibleVecinos: true,
  } as never);
  vi.mocked(enviarPushUsuario).mockResolvedValue(undefined);
});

describe("POST /api/incidentes/[id]/comentarios", () => {
  it("I-297 un VECINO comenta el incidente 7 visible, el texto se recorta y responde 201 con el comentario y su autor", async () => {
    const guardado = {
      id: 1,
      texto: "Vi una moto azul",
      usuario: { id: 42, nombre: "Ana", apellido: "Paz", rol: "VECINO" },
    };
    vi.mocked(prisma.comentarioIncidente.create).mockResolvedValue(
      guardado as never,
    );

    const res = await POST(
      pedido({ texto: "  Vi una moto azul  " }),
      params("7"),
    );

    expect(res.status).toBe(201);
    expect(prisma.comentarioIncidente.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { incidenteId: 7, usuarioId: 42, texto: "Vi una moto azul" },
      }),
    );
    const json = await res.json();
    expect(json.texto).toBe("Vi una moto azul");
    expect(json.usuario).toMatchObject({
      nombre: "Ana",
      apellido: "Paz",
      rol: "VECINO",
    });
  });

  it.each([[""], ["   "]])(
    "I-298 el texto %j responde 400 con el mensaje de vacío y no guarda",
    async (texto) => {
      const res = await POST(pedido({ texto }), params("7"));

      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe(
        "El comentario no puede estar vacío.",
      );
      expect(prisma.comentarioIncidente.create).not.toHaveBeenCalled();
    },
  );

  it("I-299 tabla de bordes del largo: 1000 pasa, 1001 responde 400, 1000 con espacios alrededor pasa", async () => {
    vi.mocked(prisma.comentarioIncidente.create).mockResolvedValue({
      id: 1,
      usuario: { id: 42, nombre: "Ana", apellido: "Paz", rol: "VECINO" },
    } as never);

    const justo = await POST(pedido({ texto: "a".repeat(1000) }), params("7"));
    expect(justo.status).toBe(201);

    const conEspacios = await POST(
      pedido({ texto: `  ${"a".repeat(1000)}  ` }),
      params("7"),
    );
    expect(conEspacios.status).toBe(201);

    vi.mocked(prisma.comentarioIncidente.create).mockClear();
    const largo = await POST(pedido({ texto: "a".repeat(1001) }), params("7"));
    expect(largo.status).toBe(400);
    expect((await largo.json()).error).toBe(
      "El comentario puede tener hasta 1000 caracteres.",
    );
    expect(prisma.comentarioIncidente.create).not.toHaveBeenCalled();
  });

  it("I-300 con ADMIN, un incidente que no existe o un id que no es número responde 404 y no guarda", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "1", name: "Ad", email: "ad@x.com", role: "ADMIN" },
    } as never);

    vi.mocked(prisma.incidente.findUnique).mockResolvedValue(null as never);
    const noExiste = await POST(pedido({ texto: "hola" }), params("7"));
    expect(noExiste.status).toBe(404);
    expect(prisma.comentarioIncidente.create).not.toHaveBeenCalled();

    vi.mocked(prisma.incidente.findUnique).mockClear();
    const noNumero = await POST(pedido({ texto: "hola" }), params("abc"));
    expect(noNumero.status).toBe(404);
    expect(prisma.incidente.findUnique).not.toHaveBeenCalled();
    expect(prisma.comentarioIncidente.create).not.toHaveBeenCalled();
  });

  it("I-301 un VECINO comenta un incidente con visibleVecinos false y responde 404 sin guardar", async () => {
    vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
      id: 7,
      visibleVecinos: false,
    } as never);

    const res = await POST(pedido({ texto: "hola" }), params("7"));

    expect(res.status).toBe(404);
    expect(prisma.comentarioIncidente.create).not.toHaveBeenCalled();
  });

  it("I-324 un VECINO comenta el incidente 7 oculto de un SEGURIDAD y responde 404 sin guardar ni mandar push", async () => {
    vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
      id: 7,
      visibleVecinos: false,
      reportadoPorId: 5,
      reportadoPor: { rol: "SEGURIDAD" },
    } as never);

    const res = await POST(pedido({ texto: "hola" }), params("7"));

    expect(res.status).toBe(404);
    expect(prisma.comentarioIncidente.create).not.toHaveBeenCalled();
    expect(enviarPushUsuario).not.toHaveBeenCalled();
  });

  it.each([["REFERENTE_MANZANA"], ["TESORERO"], ["SEGURIDAD"], ["ADMIN"]])(
    "I-302 %s comenta un incidente oculto y responde 201",
    async (role) => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: "42", name: "Ana", email: "ana@x.com", role },
      } as never);
      vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
        id: 7,
        visibleVecinos: false,
        reportadoPorId: 5,
        reportadoPor: { rol: "SEGURIDAD" },
      } as never);
      vi.mocked(prisma.comentarioIncidente.create).mockResolvedValue({
        id: 1,
        texto: "hola",
        usuario: { id: 42, nombre: "Ana", apellido: "Paz", rol: "VECINO" },
      } as never);

      const res = await POST(pedido({ texto: "hola" }), params("7"));

      expect(res.status).toBe(201);
      expect(prisma.comentarioIncidente.create).toHaveBeenCalledTimes(1);
    },
  );

  it("I-308 sin sesión responde 401 y no guarda", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);

    const res = await POST(pedido({ texto: "hola" }), params("7"));

    expect(res.status).toBe(401);
    expect(prisma.comentarioIncidente.create).not.toHaveBeenCalled();
  });

  it("I-312 un VECINO comenta y create se llama exactamente con los datos y el autor sin email ni teléfono", async () => {
    vi.mocked(prisma.comentarioIncidente.create).mockResolvedValue({
      id: 1,
      usuario: { id: 42, nombre: "Ana", apellido: "Paz", rol: "VECINO" },
    } as never);

    await POST(pedido({ texto: "Vi una moto azul" }), params("7"));

    expect(prisma.comentarioIncidente.create).toHaveBeenCalledWith({
      data: { incidenteId: 7, usuarioId: 42, texto: "Vi una moto azul" },
      include: {
        usuario: {
          select: { id: true, nombre: true, apellido: true, rol: true },
        },
      },
    });
  });

  it("I-318 (regresión) tabla del id del incidente: el 12 oculto responde 404 para un VECINO y un comentario válido en el 12 se crea con incidenteId 12", async () => {
    vi.mocked(prisma.incidente.findUnique).mockImplementation((async (args: {
      where: { id: number };
    }) =>
      args.where.id === 7
        ? { id: 7, visibleVecinos: true }
        : { id: 12, visibleVecinos: false }) as never);

    // (a) el incidente 12 está oculto
    const oculto = await POST(pedido({ texto: "Hola" }), params("12"));
    expect(oculto.status).toBe(404);
    expect(prisma.comentarioIncidente.create).not.toHaveBeenCalled();

    // (b) el incidente 12 visible se comenta con incidenteId 12
    vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
      id: 12,
      visibleVecinos: true,
    } as never);
    vi.mocked(prisma.comentarioIncidente.create).mockResolvedValue({
      id: 1,
      usuario: { id: 42, nombre: "Ana", apellido: "Paz", rol: "VECINO" },
    } as never);
    const res = await POST(pedido({ texto: "Hola" }), params("12"));
    expect(res.status).toBe(201);
    expect(prisma.comentarioIncidente.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { incidenteId: 12, usuarioId: 42, texto: "Hola" },
      }),
    );
  });

  it("I-319 el usuario 42 (Ana Paz) comenta el incidente 7 del usuario 5 y se avisa al autor con el payload exacto, 201", async () => {
    vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
      id: 7,
      visibleVecinos: true,
      reportadoPorId: 5,
    } as never);
    vi.mocked(prisma.comentarioIncidente.create).mockResolvedValue({
      id: 1,
      texto: "Vi una moto",
      usuario: { id: 42, nombre: "Ana", apellido: "Paz", rol: "VECINO" },
    } as never);

    const res = await POST(pedido({ texto: "Vi una moto" }), params("7"));

    expect(res.status).toBe(201);
    expect(enviarPushUsuario).toHaveBeenCalledTimes(1);
    expect(enviarPushUsuario).toHaveBeenCalledWith(5, {
      title: "💬 Nuevo comentario en tu incidente",
      body: "Ana Paz: Vi una moto",
      url: "/incidentes/7",
      tag: "incidente-7",
    });
  });

  it.each([
    [120, 120],
    [121, 120],
  ])(
    "I-320 con %i caracteres el cuerpo lleva %i del texto",
    async (largo, esperado) => {
      const texto = "a".repeat(largo - 1) + "b";
      vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
        id: 7,
        visibleVecinos: true,
        reportadoPorId: 5,
      } as never);
      vi.mocked(prisma.comentarioIncidente.create).mockResolvedValue({
        id: 1,
        texto,
        usuario: { id: 42, nombre: "Ana", apellido: "Paz", rol: "VECINO" },
      } as never);

      const res = await POST(pedido({ texto }), params("7"));

      expect(res.status).toBe(201);
      expect(enviarPushUsuario).toHaveBeenCalledWith(
        5,
        expect.objectContaining({
          body: `Ana Paz: ${texto.slice(0, esperado)}`,
        }),
      );
    },
  );

  it("I-321 el usuario 42 comenta el incidente 7 que reportó él mismo, no se avisa a nadie, 201", async () => {
    vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
      id: 7,
      visibleVecinos: true,
      reportadoPorId: 42,
    } as never);
    vi.mocked(prisma.comentarioIncidente.create).mockResolvedValue({
      id: 1,
      texto: "Vi una moto",
      usuario: { id: 42, nombre: "Ana", apellido: "Paz", rol: "VECINO" },
    } as never);

    const res = await POST(pedido({ texto: "Vi una moto" }), params("7"));

    expect(res.status).toBe(201);
    expect(enviarPushUsuario).not.toHaveBeenCalled();
  });

  it("I-323 enviarPushUsuario rechaza, responde 201 con el comentario y no queda un rechazo sin manejar", async () => {
    vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
      id: 7,
      visibleVecinos: true,
      reportadoPorId: 5,
      reportadoPor: { rol: "VECINO" },
    } as never);
    vi.mocked(prisma.comentarioIncidente.create).mockResolvedValue({
      id: 1,
      texto: "Vi una moto",
      usuario: { id: 42, nombre: "Ana", apellido: "Paz", rol: "VECINO" },
    } as never);
    vi.mocked(enviarPushUsuario).mockImplementationOnce(() => {
      // El espía de vitest engancha un manejador a la promesa que devuelve y
      // oculta el rechazo; con su primer `then` anulado, el rechazo queda sin
      // manejar salvo que el código le ponga un `catch`.
      const rechazo = Promise.reject(new Error("push caído"));
      const thenReal = rechazo.then.bind(rechazo);
      let primero = true;
      rechazo.then = ((...args: Parameters<typeof thenReal>) => {
        if (primero) {
          primero = false;
          return rechazo;
        }
        return thenReal(...args);
      }) as typeof rechazo.then;
      return rechazo;
    });

    const res = await POST(pedido({ texto: "Vi una moto" }), params("7"));
    await new Promise((r) => setTimeout(r, 0));

    expect(res.status).toBe(201);
    expect((await res.json()).id).toBe(1);
    expect(enviarPushUsuario).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["VECINO", false],
    ["ADMIN", true],
    ["SEGURIDAD", true],
    ["REFERENTE_MANZANA", true],
    ["TESORERO", true],
  ])(
    "I-322 un ADMIN comenta el incidente 7 oculto de un autor %s, se avisa: %s",
    async (rolAutor, seAvisa) => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: "42", name: "Ana", email: "ana@x.com", role: "ADMIN" },
      } as never);
      vi.mocked(prisma.incidente.findUnique).mockResolvedValue({
        id: 7,
        visibleVecinos: false,
        reportadoPorId: 5,
        reportadoPor: { rol: rolAutor },
      } as never);
      vi.mocked(prisma.comentarioIncidente.create).mockResolvedValue({
        id: 1,
        texto: "Vi una moto",
        usuario: { id: 42, nombre: "Ana", apellido: "Paz", rol: "ADMIN" },
      } as never);

      const res = await POST(pedido({ texto: "Vi una moto" }), params("7"));

      expect(res.status).toBe(201);
      if (seAvisa) {
        expect(enviarPushUsuario).toHaveBeenCalledWith(5, {
          title: "💬 Nuevo comentario en tu incidente",
          body: "Ana Paz: Vi una moto",
          url: "/incidentes/7",
          tag: "incidente-7",
        });
      } else {
        expect(enviarPushUsuario).not.toHaveBeenCalled();
      }
    },
  );
});
