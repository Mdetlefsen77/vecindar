import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/guard", () => ({
  requireSession: vi.fn(),
  getUserId: vi.fn(),
}));
vi.mock("@/lib/prisma/client", () => ({
  prisma: { aviso: { count: vi.fn(), create: vi.fn() } },
}));
vi.mock("@/lib/push/enviarPush", () => ({
  enviarPushBroadcast: vi.fn(),
}));

import { NextRequest } from "next/server";
import { requireSession, getUserId } from "@/lib/api/guard";
import { prisma } from "@/lib/prisma/client";
import { POST } from "@/app/api/avisos/route";

function pedido(body: unknown) {
  return new NextRequest("http://localhost/api/avisos", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

const avisoValido = {
  tipo: "ANIMALES",
  ubicacion: "Calle K esq. 3",
  duracion: "H24",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
  vi.mocked(requireSession).mockResolvedValue({ session: {} } as never);
  vi.mocked(getUserId).mockReturnValue(7);
  vi.mocked(prisma.aviso.count).mockResolvedValue(0 as never);
  vi.mocked(prisma.aviso.create).mockResolvedValue({ id: 1 } as never);
});

describe("POST /api/avisos", () => {
  it("I-277 un aviso válido con 3 fotos responde 201 y se guarda con las 3 en el mismo orden", async () => {
    const imagenes = [
      "https://abc.supabase.co/storage/v1/object/public/images/11111111-1111-4111-8111-111111111111.jpg",
      "https://abc.supabase.co/storage/v1/object/public/images/22222222-2222-4222-8222-222222222222.jpg",
      "https://abc.supabase.co/storage/v1/object/public/images/33333333-3333-4333-8333-333333333333.jpg",
    ];

    const res = await POST(pedido({ ...avisoValido, imagenes }));

    expect(res.status).toBe(201);
    expect(prisma.aviso.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ imagenes }),
      }),
    );
  });

  it("I-278 · un aviso con 4 fotos responde 400 con el tope y no se guarda", async () => {
    const imagenes = ["a", "b", "c", "d"].map(
      (n) =>
        `https://abc.supabase.co/storage/v1/object/public/images/${n.repeat(8)}-${n.repeat(4)}-4${n.repeat(3)}-8${n.repeat(3)}-${n.repeat(12)}.jpg`,
    );

    const res = await POST(pedido({ ...avisoValido, imagenes }));

    expect(res.status).toBe(400);
    expect(JSON.stringify(await res.json())).toContain(
      "Podés subir hasta 3 fotos.",
    );
    expect(prisma.aviso.create).not.toHaveBeenCalled();
  });

  it("I-279 · una foto que no es URL responde 400 y no se guarda", async () => {
    const imagenes = [
      "https://abc.supabase.co/storage/v1/object/public/images/11111111-1111-4111-8111-111111111111.jpg",
      "foto.jpg",
    ];

    const res = await POST(pedido({ ...avisoValido, imagenes }));

    expect(res.status).toBe(400);
    expect(prisma.aviso.create).not.toHaveBeenCalled();
  });

  it("I-280 · un aviso sin imagenes responde 201 y se guarda sin fotos", async () => {
    const res = await POST(pedido(avisoValido));

    expect(res.status).toBe(201);
    expect(prisma.aviso.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ imagenes: [] }),
      }),
    );
  });

  it.each([
    "https://evil.example.com/x.jpg",
    "http://x.supabase.co/a.jpg",
    "data:image/png;base64,AA",
  ])(
    "I-287 · la foto %s no es de la subida de la app: 400 y no se guarda",
    async (foto) => {
      const res = await POST(pedido({ ...avisoValido, imagenes: [foto] }));

      expect(res.status).toBe(400);
      expect(prisma.aviso.create).not.toHaveBeenCalled();
    },
  );

  it.each([
    "https://otro.supabase.co/storage/v1/object/public/images/11111111-1111-4111-8111-111111111111.jpg",
    "https://abc.supabase.co.evil.com/storage/v1/object/public/images/11111111-1111-4111-8111-111111111111.jpg",
    "https://evilsupabase.co/storage/v1/object/public/images/11111111-1111-4111-8111-111111111111.jpg",
    "https://abc.supabase.co/storage/v1/object/public/otro/11111111-1111-4111-8111-111111111111.jpg",
  ])(
    "I-288 · la foto %s no es del proyecto ni del bucket de la app: 400 y no se guarda",
    async (foto) => {
      const res = await POST(pedido({ ...avisoValido, imagenes: [foto] }));

      expect(res.status).toBe(400);
      expect(prisma.aviso.create).not.toHaveBeenCalled();
    },
  );

  it.each([
    [
      "a) sin NEXT_PUBLIC_SUPABASE_URL",
      "",
      "https://abc.supabase.co/storage/v1/object/public/images/11111111-1111-4111-8111-111111111111.jpg",
    ],
    [
      "b) la ruta del bucket aparece más adentro",
      "https://abc.supabase.co",
      "https://abc.supabase.co/storage/v1/object/public/otro/x/storage/v1/object/public/images/11111111-1111-4111-8111-111111111111.jpg",
    ],
    [
      "c) un bucket que empieza igual",
      "https://abc.supabase.co",
      "https://abc.supabase.co/storage/v1/object/public/images-otro/11111111-1111-4111-8111-111111111111.jpg",
    ],
    [
      "d) con http en vez de https",
      "https://abc.supabase.co",
      "http://abc.supabase.co/storage/v1/object/public/images/11111111-1111-4111-8111-111111111111.jpg",
    ],
  ])("I-291 · caso %s: 400 y no se guarda", async (_caso, origen, foto) => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", origen);

    const res = await POST(pedido({ ...avisoValido, imagenes: [foto] }));

    expect(res.status).toBe(400);
    expect(prisma.aviso.create).not.toHaveBeenCalled();
  });

  const base = "https://abc.supabase.co/storage/v1/object/public/images/";
  const uuid = "11111111-1111-4111-8111-111111111111";

  it.each([
    ["nombre larguísimo", `${base}${"a".repeat(10_000)}.jpg`],
    ["nombre que no es un uuid", `${base}no-es-un-uuid.jpg`],
    ["extensión que la subida no genera", `${base}${uuid}.exe`],
    ["con query", `${base}${uuid}.jpg?x=1`],
  ])("I-292 · %s: 400 y no se guarda", async (_caso, foto) => {
    const res = await POST(pedido({ ...avisoValido, imagenes: [foto] }));

    expect(res.status).toBe(400);
    expect(prisma.aviso.create).not.toHaveBeenCalled();
  });

  it("I-293 · con NEXT_PUBLIC_SUPABASE_URL con barra final, una foto válida responde 201", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co/");

    const res = await POST(
      pedido({ ...avisoValido, imagenes: [`${base}${uuid}.jpg`] }),
    );

    expect(res.status).toBe(201);
    expect(prisma.aviso.create).toHaveBeenCalled();
  });

  it.each([
    ["ruta antes del uuid", `${base}x/${uuid}.jpg`],
    ["un dígito hexadecimal de más en el último bloque", `${base}${uuid}1.jpg`],
    [
      "una g en el último bloque",
      `${base}11111111-1111-4111-8111-11111111111g.jpg`,
    ],
    ["sin el punto de la extensión", `${base}${uuid}xjpg`],
  ])("I-294 · %s: 400 y no se guarda", async (_caso, foto) => {
    const res = await POST(pedido({ ...avisoValido, imagenes: [foto] }));

    expect(res.status).toBe(400);
    expect(prisma.aviso.create).not.toHaveBeenCalled();
  });

  it.each(["jpg", "png", "webp", "gif", "heic", "heif"])(
    "I-295 · una foto .%s de la subida responde 201",
    async (ext) => {
      const res = await POST(
        pedido({ ...avisoValido, imagenes: [`${base}${uuid}.${ext}`] }),
      );

      expect(res.status).toBe(201);
      expect(prisma.aviso.create).toHaveBeenCalled();
    },
  );

  const bloques = uuid.split("-");
  const conBloque = (i: number, valor: string) =>
    bloques.map((b, j) => (j === i ? valor : b)).join("-");
  const casosUuid: [string, string][] = [
    ...[0, 1, 2, 3].map((i): [string, string] => [
      `bloque ${i + 1} con un dígito de más`,
      conBloque(i, bloques[i] + "1"),
    ]),
    ...[0, 1, 2, 3, 4].map((i): [string, string] => [
      `bloque ${i + 1} con un dígito de menos`,
      conBloque(i, bloques[i].slice(1)),
    ]),
    ...[0, 1, 2, 3].map((i): [string, string] => [
      `bloque ${i + 1} con una g`,
      conBloque(i, "g" + bloques[i].slice(1)),
    ]),
    ...[0, 1, 2, 3].map((i): [string, string] => [
      `guion ${i + 1} cambiado por punto`,
      bloques.slice(0, i + 1).join("-") + "." + bloques.slice(i + 1).join("-"),
    ]),
  ];

  it.each(casosUuid)(
    "I-296 · %s: 400 y no se guarda",
    async (_caso, nombre) => {
      const res = await POST(
        pedido({ ...avisoValido, imagenes: [`${base}${nombre}.jpg`] }),
      );

      expect(res.status).toBe(400);
      expect(prisma.aviso.create).not.toHaveBeenCalled();
    },
  );
});
