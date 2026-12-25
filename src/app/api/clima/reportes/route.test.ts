import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/guard", () => ({
  requireSession: vi.fn(),
  getUserId: vi.fn(),
}));
vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    reporteClima: { count: vi.fn(), create: vi.fn(), findFirst: vi.fn() },
    $transaction: vi.fn(),
  },
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: vi.fn(),
}));
vi.mock("@/lib/push/enviarPush", () => ({ enviarPushBroadcast: vi.fn() }));

import { NextRequest, NextResponse, after } from "next/server";
import { encode } from "next-auth/jwt";
import { requireSession, getUserId } from "@/lib/api/guard";
import { prisma } from "@/lib/prisma/client";
import { enviarPushBroadcast } from "@/lib/push/enviarPush";
import { POST } from "@/app/api/clima/reportes/route";

function pedido(body: unknown) {
  return new NextRequest("http://localhost/api/clima/reportes", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireSession).mockResolvedValue({ session: {} } as never);
  vi.mocked(getUserId).mockReturnValue(7);
  vi.mocked(prisma.reporteClima.count).mockResolvedValue(0 as never);
  vi.mocked(prisma.reporteClima.findFirst).mockResolvedValue(null);
  vi.mocked(prisma.$transaction).mockImplementation((async (
    cb: (tx: unknown) => Promise<unknown>,
  ) =>
    cb({ reporteClima: prisma.reporteClima, $executeRaw: vi.fn() })) as never);
});

describe("POST /api/clima/reportes", () => {
  const eco = () =>
    vi.mocked(prisma.reporteClima.create).mockImplementation((async ({
      data,
    }: {
      data: object;
    }) => ({
      id: 1,
      createdAt: new Date("2026-12-11T15:00:00.000Z"),
      ...data,
    })) as never);

  it("I-372 · un reporte válido responde 201 con el reporte guardado y el autor es el usuario de la sesión", async () => {
    vi.mocked(getUserId).mockReturnValue(42);
    const createdAt = new Date("2026-12-11T15:00:00.000Z");
    vi.mocked(prisma.reporteClima.create).mockResolvedValue({
      id: 9,
      autorId: 42,
      tipo: "GRANIZO",
      detalle: "Piedras chicas",
      imagenes: [],
      latitud: -31.496,
      longitud: -64.2777,
      createdAt,
    } as never);

    const res = await POST(
      pedido({
        tipo: "GRANIZO",
        detalle: "Piedras chicas",
        latitud: -31.496,
        longitud: -64.2777,
      }),
    );

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      id: 9,
      tipo: "GRANIZO",
      detalle: "Piedras chicas",
      imagenes: [],
      latitud: -31.496,
      longitud: -64.2777,
      createdAt: createdAt.toISOString(),
    });
    expect(prisma.reporteClima.create).toHaveBeenCalledWith({
      data: {
        autorId: 42,
        tipo: "GRANIZO",
        detalle: "Piedras chicas",
        imagenes: [],
        latitud: -31.496,
        longitud: -64.2777,
        avisado: true,
      },
    });
  });

  // filtra de verdad por el `where` que recibe
  const conPrevios = (
    previos: {
      autorId: number;
      tipo: string;
      avisado: boolean;
      createdAt: Date;
    }[],
  ) =>
    vi.mocked(prisma.reporteClima.findFirst).mockImplementation((async ({
      where,
      orderBy,
    }: {
      where: Record<string, unknown>;
      orderBy?: { createdAt: "desc" };
    }) => {
      const cumple = (valor: unknown, filtro: unknown) => {
        if (typeof filtro !== "object") return valor === filtro;
        const { gt, gte } = filtro as { gt?: Date; gte?: Date };
        return gt ? (valor as Date) > gt : (valor as Date) >= gte!;
      };
      const filas = previos.filter((fila) =>
        Object.entries(where).every(([campo, filtro]) =>
          cumple(fila[campo as keyof typeof fila], filtro),
        ),
      );
      if (orderBy) filas.sort((a, b) => +b.createdAt - +a.createdAt);
      return filas[0] ?? null;
    }) as never);

  // mutex por clave: cada lock dura hasta que termina su transacción
  const conMutexPorClave = () => {
    const colas = new Map<string, Promise<void>>();
    vi.mocked(prisma.$transaction).mockImplementation((async (
      cb: (tx: unknown) => Promise<unknown>,
    ) => {
      const locks: (() => void)[] = [];
      const tx = {
        reporteClima: prisma.reporteClima,
        $executeRaw: async (_: unknown, ...claves: unknown[]) => {
          const clave = claves.join(",");
          const previa = colas.get(clave) ?? Promise.resolve();
          colas.set(clave, new Promise<void>((r) => locks.push(r)));
          await previa;
        },
      };
      try {
        return await cb(tx);
      } finally {
        locks.forEach((liberar) => liberar());
      }
    }) as never);
  };

  it("I-483 · (seguridad) un reporte responde 201 sin avisado, se guarda con avisado: true y after manda un solo push a todos menos al autor", async () => {
    vi.mocked(getUserId).mockReturnValue(42);
    const createdAt = new Date("2026-12-24T15:00:00.000Z");
    const datos = {
      tipo: "VIENTO_FUERTE",
      detalle: "Voló un techo",
      latitud: -31.496,
      longitud: -64.2777,
    };
    vi.mocked(prisma.reporteClima.create).mockResolvedValue({
      id: 9,
      autorId: 42,
      avisado: true,
      imagenes: [],
      createdAt,
      ...datos,
    } as never);

    const res = await POST(pedido(datos));

    expect(res.status).toBe(201);
    expect(await res.json()).toStrictEqual({
      id: 9,
      tipo: "VIENTO_FUERTE",
      detalle: "Voló un techo",
      imagenes: [],
      latitud: -31.496,
      longitud: -64.2777,
      createdAt: createdAt.toISOString(),
    });
    expect(prisma.reporteClima.create).toHaveBeenCalledWith({
      data: { ...datos, imagenes: [], autorId: 42, avisado: true },
    });

    expect(after).toHaveBeenCalledTimes(1);
    const tarea = vi.mocked(after).mock.calls[0][0] as () => Promise<void>;
    await tarea();

    expect(enviarPushBroadcast).toHaveBeenCalledTimes(1);
    expect(enviarPushBroadcast).toHaveBeenCalledWith(
      {
        title: "💨 Viento fuerte en el barrio",
        body: "Voló un techo",
        url: "/clima#reporte-9",
        tag: "clima-VIENTO_FUERTE",
      },
      42,
    );
  });

  describe("I-484 · (seguridad) como mucho un push cada 30 minutos por tipo", () => {
    const AHORA = new Date("2026-12-24T15:00:00.000Z");
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(AHORA);
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    const MINUTO = 60 * 1000;
    const previo = (tipo: string, avisado: boolean, hace: number) => ({
      autorId: 7,
      tipo,
      avisado,
      createdAt: new Date(AHORA.getTime() - hace),
    });

    it.each([
      ...["GRANIZO", "LLUVIA_FUERTE", "VIENTO_FUERTE", "CALLE_ANEGADA"].map(
        (tipo) => ({
          caso: `${tipo} avisado hace 30 min menos 1 ms`,
          tipo,
          previos: [previo(tipo, true, 30 * MINUTO - 1)],
          avisa: false,
        }),
      ),
      {
        caso: "uno avisado hace 20 min y otro sin avisar hace 5 min",
        tipo: "GRANIZO",
        previos: [
          previo("GRANIZO", true, 20 * MINUTO),
          previo("GRANIZO", false, 5 * MINUTO),
        ],
        avisa: false,
      },
      {
        caso: "I-489 · el mismo vecino avisó hace 5 min",
        tipo: "GRANIZO",
        previos: [{ ...previo("GRANIZO", true, 5 * MINUTO), autorId: 42 }],
        avisa: false,
      },
      {
        caso: "GRANIZO avisado hace 30 min justos",
        tipo: "GRANIZO",
        previos: [previo("GRANIZO", true, 30 * MINUTO)],
        avisa: true,
      },
      {
        caso: "GRANIZO sin avisar hace 5 min",
        tipo: "GRANIZO",
        previos: [previo("GRANIZO", false, 5 * MINUTO)],
        avisa: true,
      },
      {
        caso: "LLUVIA_FUERTE avisado hace 5 min",
        tipo: "GRANIZO",
        previos: [previo("LLUVIA_FUERTE", true, 5 * MINUTO)],
        avisa: true,
      },
    ])("$caso → push: $avisa", async ({ tipo, previos, avisa }) => {
      vi.mocked(getUserId).mockReturnValue(42);
      conPrevios(previos);
      eco();

      const res = await POST(
        pedido({ tipo, latitud: -31.496, longitud: -64.2777 }),
      );
      for (const [tarea] of vi.mocked(after).mock.calls) {
        await (tarea as () => Promise<void>)();
      }

      expect(res.status).toBe(201);
      expect(prisma.reporteClima.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ avisado: avisa }),
      });
      expect(enviarPushBroadcast).toHaveBeenCalledTimes(avisa ? 1 : 0);
    });
  });

  describe("I-485 · (seguridad) dos reportes simultáneos", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-12-24T15:00:00.000Z"));
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("del mismo tipo y de autores distintos: los dos 201 y un solo push, el del que entra primero", async () => {
      vi.mocked(getUserId).mockReturnValueOnce(7).mockReturnValueOnce(42);
      const guardados: Parameters<typeof conPrevios>[0] = [];
      conPrevios(guardados);
      vi.mocked(prisma.reporteClima.create).mockImplementation((async ({
        data,
      }: {
        data: { autorId: number; tipo: string; avisado: boolean };
      }) => {
        await Promise.resolve();
        const fila = { ...data, createdAt: new Date() };
        guardados.push(fila);
        return { id: guardados.length, ...fila };
      }) as never);
      conMutexPorClave();
      const datos = { tipo: "GRANIZO", latitud: -31.496, longitud: -64.2777 };

      const res = await Promise.all([POST(pedido(datos)), POST(pedido(datos))]);
      for (const [tarea] of vi.mocked(after).mock.calls) {
        await (tarea as () => Promise<void>)();
      }

      expect(res.map((r) => r.status)).toEqual([201, 201]);
      expect(enviarPushBroadcast).toHaveBeenCalledTimes(1);
      expect(enviarPushBroadcast).toHaveBeenCalledWith(expect.anything(), 7);
      expect(guardados.filter((fila) => fila.avisado)).toEqual([
        expect.objectContaining({ autorId: 7 }),
      ]);
    });
  });

  it("I-486 · si el envío del push falla, responde 201, la tarea de after no rechaza y el error va a console.error", async () => {
    const error = new Error("falló la búsqueda de suscripciones");
    vi.mocked(enviarPushBroadcast).mockRejectedValueOnce(error);
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    eco();

    const res = await POST(
      pedido({ tipo: "GRANIZO", latitud: -31.496, longitud: -64.2777 }),
    );
    const tarea = vi.mocked(after).mock.calls[0][0] as () => Promise<void>;

    expect(res.status).toBe(201);
    await expect(tarea()).resolves.toBeUndefined();
    expect(consola).toHaveBeenCalledWith(expect.any(String), error);
    consola.mockRestore();
  });

  it("I-373 · sin sesión responde 401 y no llama a create ni a count", async () => {
    vi.mocked(requireSession).mockResolvedValue({
      response: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    } as never);

    const res = await POST(
      pedido({ tipo: "GRANIZO", latitud: -31.496, longitud: -64.2777 }),
    );

    expect(res.status).toBe(401);
    expect(prisma.reporteClima.create).not.toHaveBeenCalled();
    expect(prisma.reporteClima.count).not.toHaveBeenCalled();
  });

  it.each(["GRANIZO", "LLUVIA_FUERTE", "VIENTO_FUERTE", "CALLE_ANEGADA"])(
    "I-374 · el tipo %s responde 201 con ese tipo",
    async (tipo) => {
      eco();

      const res = await POST(
        pedido({ tipo, detalle: "x", latitud: -31.496, longitud: -64.2777 }),
      );

      expect(res.status).toBe(201);
      expect((await res.json()).tipo).toBe(tipo);
    },
  );

  it.each([
    ["TORMENTA", { tipo: "TORMENTA" }],
    ["vacío", { tipo: "" }],
    ["en minúsculas", { tipo: "granizo" }],
    ["ausente", {}],
  ])(
    "I-374 · el tipo %s responde 400 con 'Elegí qué pasa.' y no guarda",
    async (_caso, tipo) => {
      const res = await POST(
        pedido({ ...tipo, detalle: "x", latitud: -31.496, longitud: -64.2777 }),
      );

      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("Elegí qué pasa.");
      expect(prisma.reporteClima.create).not.toHaveBeenCalled();
    },
  );

  const SIN_PUNTO = "Marcá en el mapa dónde es, dentro del barrio.";
  const base = {
    tipo: "GRANIZO",
    detalle: "x",
    latitud: -31.496,
    longitud: -64.2777,
  };

  it.each([
    ["latitud mínima", { latitud: -31.5025 }],
    ["latitud máxima", { latitud: -31.49 }],
    ["longitud mínima", { longitud: -64.283 }],
    ["longitud máxima", { longitud: -64.272 }],
  ])("I-375 · el borde %s responde 201", async (_caso, punto) => {
    eco();

    const res = await POST(pedido({ ...base, ...punto }));

    expect(res.status).toBe(201);
  });

  it.each([
    ["latitud bajo el borde", { latitud: -31.5026 }],
    ["latitud sobre el borde", { latitud: -31.4899 }],
    ["longitud bajo el borde", { longitud: -64.2831 }],
    ["longitud sobre el borde", { longitud: -64.2719 }],
    ["latitud en texto", { latitud: "-31.4960" }],
    ["latitud null", { latitud: null }],
    ["latitud ausente", { latitud: undefined }],
    ["longitud en texto", { longitud: "-64.2777" }],
    ["longitud null", { longitud: null }],
    ["longitud ausente", { longitud: undefined }],
  ])(
    "I-375 · %s responde 400 con el mensaje del punto y no guarda",
    async (_caso, punto) => {
      const res = await POST(pedido({ ...base, ...punto }));

      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe(SIN_PUNTO);
      expect(prisma.reporteClima.create).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["ausente", undefined, null],
    ["vacío", "", null],
    ["solo espacios", "   ", null],
    ["con espacios alrededor", "  Piedras  ", "Piedras"],
    ["de 300 caracteres", "a".repeat(300), "a".repeat(300)],
  ])(
    "I-376 · el detalle %s responde 201 con el detalle guardado",
    async (_caso, detalle, guardado) => {
      eco();

      const res = await POST(pedido({ ...base, detalle }));

      expect(res.status).toBe(201);
      expect((await res.json()).detalle).toBe(guardado);
      expect(prisma.reporteClima.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ detalle: guardado }),
      });
    },
  );

  it("I-376 · el detalle de 301 caracteres responde 400 con 'El detalle es demasiado largo.' y no guarda", async () => {
    const res = await POST(pedido({ ...base, detalle: "a".repeat(301) }));

    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("El detalle es demasiado largo.");
    expect(prisma.reporteClima.create).not.toHaveBeenCalled();
  });

  const UUID = "0b9f3c1e-5d2a-4c7b-8e1f-123456789abc";
  const SUBIDA = `https://abc.supabase.co/storage/v1/object/public/images/${UUID}.jpg`;

  describe("I-377 · fotos (hasta 3)", () => {
    beforeEach(() => {
      vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
    });
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    const subida = (n: number) =>
      SUBIDA.replace(`${UUID}.jpg`, `${UUID.slice(0, -1)}${n}.jpg`);

    it.each([
      ["ausentes", undefined, []],
      ["vacías", [], []],
      ["una de la subida", [SUBIDA], [SUBIDA]],
      [
        "tres de la subida",
        [subida(1), subida(2), subida(3)],
        [subida(1), subida(2), subida(3)],
      ],
    ])(
      "las fotos %s responden 201 con las fotos guardadas",
      async (_caso, imagenes, guardadas) => {
        eco();

        const res = await POST(pedido({ ...base, imagenes }));

        expect(res.status).toBe(201);
        expect((await res.json()).imagenes).toEqual(guardadas);
        expect(prisma.reporteClima.create).toHaveBeenCalledWith({
          data: expect.objectContaining({ imagenes: guardadas }),
        });
      },
    );

    it("cuatro fotos responden 400 con el mensaje del tope y no guarda", async () => {
      const res = await POST(
        pedido({
          ...base,
          imagenes: [subida(1), subida(2), subida(3), subida(4)],
        }),
      );

      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("Podés subir hasta 3 fotos.");
      expect(prisma.reporteClima.create).not.toHaveBeenCalled();
    });

    it.each([
      [
        "la misma ruta en otro host",
        `https://otro.example.com/storage/v1/object/public/images/${UUID}.jpg`,
      ],
      ["javascript:alert(1)", "javascript:alert(1)"],
    ])("una foto con %s responde 400 y no guarda", async (_caso, foto) => {
      const res = await POST(pedido({ ...base, imagenes: [SUBIDA, foto] }));

      expect(res.status).toBe(400);
      expect(prisma.reporteClima.create).not.toHaveBeenCalled();
    });
  });
  describe("I-378 · tope diario", () => {
    const AHORA = new Date("2026-12-11T15:00:00.000Z");
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(AHORA);
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("con 5 reportes en 24 h responde 429 con 'Podés reportar el clima hasta 5 veces por día.' y no guarda", async () => {
      vi.mocked(prisma.reporteClima.count).mockResolvedValue(5 as never);

      const res = await POST(pedido(base));

      expect(res.status).toBe(429);
      expect((await res.json()).error).toBe(
        "Podés reportar el clima hasta 5 veces por día.",
      );
      expect(prisma.reporteClima.create).not.toHaveBeenCalled();
    });

    it("con 4 reportes en 24 h responde 201", async () => {
      vi.mocked(prisma.reporteClima.count).mockResolvedValue(4 as never);
      eco();

      const res = await POST(pedido(base));

      expect(res.status).toBe(201);
    });

    it("cuenta los reportes del autor de la sesión de las últimas 24 h", async () => {
      vi.mocked(getUserId).mockReturnValue(42);
      eco();

      await POST(pedido(base));

      expect(prisma.reporteClima.count).toHaveBeenCalledWith({
        where: {
          autorId: 42,
          createdAt: { gt: new Date("2026-12-10T15:00:00.000Z") },
        },
      });
    });
  });

  it("I-384 · 5 POST simultáneos con 4 reportes en 24 h: uno solo da 201, cuatro dan 429 y quedan 5", async () => {
    vi.mocked(getUserId).mockReturnValue(42);
    const guardados: object[] = [{}, {}, {}, {}];
    vi.mocked(prisma.reporteClima.count).mockImplementation((async () => {
      const n = guardados.length;
      await Promise.resolve();
      return n;
    }) as never);
    vi.mocked(prisma.reporteClima.create).mockImplementation((async ({
      data,
    }: {
      data: object;
    }) => {
      await Promise.resolve();
      guardados.push(data);
      return { id: guardados.length, createdAt: new Date(), ...data };
    }) as never);
    conMutexPorClave();

    const res = await Promise.all(
      Array.from({ length: 5 }, () => POST(pedido(base))),
    );

    const estados = res.map((r) => r.status).sort();
    expect(estados).toEqual([201, 429, 429, 429, 429]);
    expect(guardados).toHaveLength(5);
  });

  it("I-390 · (regresión) el lock de advisory va por autor: $executeRaw recibe las claves 38 y 42", async () => {
    vi.mocked(getUserId).mockReturnValue(42);
    eco();
    const executeRaw = vi.fn();
    vi.mocked(prisma.$transaction).mockImplementation((async (
      cb: (tx: unknown) => Promise<unknown>,
    ) =>
      cb({
        reporteClima: prisma.reporteClima,
        $executeRaw: executeRaw,
      })) as never);

    await POST(pedido(base));

    expect(executeRaw).toHaveBeenCalledTimes(2);
    expect(executeRaw.mock.calls[0].slice(1)).toEqual([38, 42]);
  });

  it("I-487 · (regresión) al recibir el 201 el push todavía no salió: se llama recién al correr la tarea de after", async () => {
    eco();

    const res = await POST(pedido(base));

    expect(res.status).toBe(201);
    expect(enviarPushBroadcast).not.toHaveBeenCalled();
    const tarea = vi.mocked(after).mock.calls[0][0] as () => Promise<void>;
    await tarea();
    expect(enviarPushBroadcast).toHaveBeenCalledTimes(1);
  });

  it.each([
    {
      caso: "sin sesión",
      datos: base,
      preparar: () =>
        vi.mocked(requireSession).mockResolvedValueOnce({
          response: NextResponse.json(
            { error: "No autorizado" },
            { status: 401 },
          ),
        } as never),
      sale: 401,
    },
    {
      caso: "con un tipo inválido",
      datos: { ...base, tipo: "TORMENTA" },
      preparar: () => {},
      sale: 400,
    },
    {
      caso: "con 5 reportes en 24 h",
      datos: base,
      preparar: () =>
        vi.mocked(prisma.reporteClima.count).mockResolvedValueOnce(5 as never),
      sale: 429,
    },
    {
      caso: "con el create que falla",
      datos: base,
      preparar: () =>
        vi
          .mocked(prisma.reporteClima.create)
          .mockRejectedValueOnce(new Error("falló el create")),
      sale: "falló el create",
    },
    {
      caso: "con el commit que falla",
      datos: base,
      preparar: () => {
        eco();
        vi.mocked(prisma.$transaction).mockImplementationOnce((async (
          cb: (tx: unknown) => Promise<unknown>,
        ) => {
          await cb({
            reporteClima: prisma.reporteClima,
            $executeRaw: vi.fn(),
          });
          throw new Error("falló el commit");
        }) as never);
      },
      sale: "falló el commit",
    },
  ])(
    "I-488 · (seguridad) (regresión) $caso no programa ni manda push",
    async ({ datos, preparar, sale }) => {
      preparar();

      const resultado = await POST(pedido(datos)).then(
        (res) => res.status,
        (err: Error) => err.message,
      );

      expect(resultado).toBe(sale);
      expect(after).not.toHaveBeenCalled();
      expect(enviarPushBroadcast).not.toHaveBeenCalled();
    },
  );
});

describe("POST /api/clima/reportes · pedidos a la vez", () => {
  const SECRET = "secreto-de-prueba-HU-52";

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  async function cookieDe(usuarioId: number) {
    const nombre = "authjs.session-token";
    const token = await encode({
      token: { id: String(usuarioId) },
      secret: SECRET,
      salt: nombre,
    });
    return `${nombre}=${token}`;
  }

  function reportarCon(cookie: string) {
    return POST(
      new NextRequest("http://localhost/api/clima/reportes", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify({
          tipo: "GRANIZO",
          latitud: -31.496,
          longitud: -64.2777,
        }),
      }),
    );
  }

  // Las próximas 5 transacciones no empiezan hasta que el test las suelta
  function retenerCinco() {
    const transaccionSimulada = vi
      .mocked(prisma.$transaction)
      .getMockImplementation()!;
    let soltar!: () => void;
    const suelta = new Promise<void>((r) => (soltar = r));
    for (let i = 0; i < 5; i++) {
      vi.mocked(prisma.$transaction).mockImplementationOnce((async (
        cb: never,
      ) => {
        await suelta;
        return transaccionSimulada(cb);
      }) as never);
    }
    return soltar;
  }

  it("I-515 · la cuenta 57, con 5 reportes en curso, recibe 429 en el sexto sin mirar la sesión ni abrir otra transacción", async () => {
    vi.stubEnv("AUTH_SECRET", SECRET);
    vi.mocked(getUserId).mockReturnValue(57);
    vi.mocked(prisma.reporteClima.create).mockResolvedValue({
      id: 1,
      createdAt: new Date(),
    } as never);
    const soltar = retenerCinco();
    const cookie = await cookieDe(57);
    const enCurso = [1, 2, 3, 4, 5].map(() => reportarCon(cookie));
    await vi.waitFor(() =>
      expect(prisma.$transaction).toHaveBeenCalledTimes(5),
    );

    const sexto = await reportarCon(cookie);

    expect(sexto.status).toBe(429);
    expect(await sexto.json()).toEqual({
      error: "Hay demasiados pedidos a la vez. Probá de nuevo en un momento.",
    });
    expect(requireSession).toHaveBeenCalledTimes(5);
    expect(prisma.$transaction).toHaveBeenCalledTimes(5);

    soltar();
    const respuestas = await Promise.all(enCurso);
    expect(respuestas.map((r) => r.status)).toEqual([201, 201, 201, 201, 201]);
  });
});
