import { describe, it, expect, vi, beforeEach } from "vitest";

const { findMany, deleteMany } = vi.hoisted(() => ({
  findMany: vi.fn(),
  deleteMany: vi.fn(),
}));

vi.mock("@/lib/prisma/client", () => ({
  prisma: { pushSubscription: { findMany, deleteMany } },
}));
vi.mock("web-push", () => ({
  default: { setVapidDetails: vi.fn(), sendNotification: vi.fn() },
}));

import webpush from "web-push";
import {
  enviarPushAdmins,
  enviarPushBroadcast,
  enviarPushSoloAdmin,
  enviarPushUsuario,
  enviarPushVecinos,
} from "./enviarPush";

const payload = { title: "t", body: "b" };

function whereUsado() {
  expect(findMany).toHaveBeenCalledTimes(1);
  return findMany.mock.calls[0][0].where;
}

describe("enviarPush: solo cuentas aprobadas", () => {
  beforeEach(() => {
    findMany.mockReset();
    findMany.mockResolvedValue([]);
  });

  it("U-43 enviarPushBroadcast busca solo usuarios verificados", async () => {
    await enviarPushBroadcast(payload);
    expect(whereUsado().usuario).toEqual(
      expect.objectContaining({ verificado: true }),
    );
  });

  it("U-43 enviarPushVecinos busca solo usuarios verificados", async () => {
    await enviarPushVecinos(payload);
    expect(whereUsado().usuario).toEqual(
      expect.objectContaining({ verificado: true }),
    );
  });

  it("U-43 enviarPushAdmins busca solo usuarios verificados", async () => {
    await enviarPushAdmins(payload);
    expect(whereUsado().usuario).toEqual(
      expect.objectContaining({ verificado: true }),
    );
  });

  it("U-43 enviarPushSoloAdmin busca solo usuarios verificados", async () => {
    await enviarPushSoloAdmin(payload);
    expect(whereUsado().usuario).toEqual(
      expect.objectContaining({ verificado: true }),
    );
  });

  it("U-43 enviarPushUsuario busca solo si el usuario está verificado", async () => {
    await enviarPushUsuario(7, payload);
    expect(whereUsado().usuario).toEqual(
      expect.objectContaining({ verificado: true }),
    );
  });

  it("U-44 enviarPushUsuario filtra por el destinatario y verificado", async () => {
    await enviarPushUsuario(7, payload);
    expect(whereUsado()).toEqual({
      usuarioId: 7,
      usuario: { verificado: true },
    });
  });

  it("U-45 enviarPushVecinos con excluirUsuarioId excluye a ese usuario", async () => {
    await enviarPushVecinos(payload, 7);
    expect(whereUsado()).toEqual({
      usuario: { rol: { notIn: ["ADMIN", "SEGURIDAD"] }, verificado: true },
      usuarioId: { not: 7 },
    });
  });

  it("U-44 enviarPushVecinos filtra por rol fuera de gestores y verificado", async () => {
    await enviarPushVecinos(payload);
    expect(whereUsado()).toEqual({
      usuario: { rol: { notIn: ["ADMIN", "SEGURIDAD"] }, verificado: true },
    });
  });

  it("U-44 enviarPushAdmins filtra por ADMIN y SEGURIDAD y verificado", async () => {
    await enviarPushAdmins(payload);
    expect(whereUsado()).toEqual({
      usuario: { rol: { in: ["ADMIN", "SEGURIDAD"] }, verificado: true },
    });
  });

  it("U-44 enviarPushSoloAdmin filtra por ADMIN y verificado", async () => {
    await enviarPushSoloAdmin(payload);
    expect(whereUsado()).toEqual({
      usuario: { rol: { in: ["ADMIN"] }, verificado: true },
    });
  });

  it("U-44 enviarPushBroadcast sin exclusión filtra solo por verificado", async () => {
    await enviarPushBroadcast(payload);
    expect(whereUsado()).toEqual({ usuario: { verificado: true } });
  });

  it("U-44 enviarPushBroadcast con excluirUsuarioId excluye a ese usuario", async () => {
    await enviarPushBroadcast(payload, 7);
    expect(whereUsado()).toEqual({
      usuario: { verificado: true },
      usuarioId: { not: 7 },
    });
  });
});

describe("enviarPush: solo servicios conocidos", () => {
  it("U-125 las direcciones desconocidas no reciben el envío, no se borran y se avisan por id", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const claves = { p256dh: "p", auth: "a" };
    findMany.mockResolvedValue([
      { id: 71, endpoint: "https://evil.com/x", ...claves },
      { id: 72, endpoint: "https://fcm.googleapis.com/x", ...claves },
      { id: 73, endpoint: "https://evil.com;.push.apple.com/a", ...claves },
    ]);

    await enviarPushBroadcast(payload);

    const envios = vi.mocked(webpush.sendNotification).mock.calls;
    expect(envios.map(([sub]) => sub.endpoint)).toEqual([
      "https://fcm.googleapis.com/x",
    ]);
    expect(deleteMany).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.any(String), [71, 73]);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("evil");
    warn.mockRestore();
  });

  it("U-130 con una sola desconocida también se avisa su id", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const claves = { p256dh: "p", auth: "a" };
    findMany.mockResolvedValue([
      { id: 71, endpoint: "https://evil.com/x", ...claves },
      { id: 72, endpoint: "https://fcm.googleapis.com/x", ...claves },
    ]);

    await enviarPushBroadcast(payload);

    expect(warn).toHaveBeenCalledWith(expect.any(String), [71]);
    warn.mockRestore();
  });
});

describe("enviarPush: todas de servicios conocidos", () => {
  it("U-126 se mandan todas y no hay aviso", async () => {
    vi.mocked(webpush.sendNotification).mockClear();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const claves = { p256dh: "p", auth: "a" };
    findMany.mockResolvedValue([
      { id: 1, endpoint: "https://fcm.googleapis.com/x", ...claves },
      { id: 2, endpoint: "https://web.push.apple.com/y", ...claves },
    ]);

    await enviarPushBroadcast(payload);

    const envios = vi.mocked(webpush.sendNotification).mock.calls;
    expect(envios.map(([sub]) => sub.endpoint)).toEqual([
      "https://fcm.googleapis.com/x",
      "https://web.push.apple.com/y",
    ]);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("enviarPush: tiempo límite", () => {
  it("U-127 cada envío lleva un tiempo límite de 10 segundos", async () => {
    vi.mocked(webpush.sendNotification).mockClear();
    const claves = { p256dh: "p", auth: "a" };
    findMany.mockResolvedValue([
      { id: 1, endpoint: "https://fcm.googleapis.com/x", ...claves },
      { id: 2, endpoint: "https://web.push.apple.com/y", ...claves },
    ]);

    await enviarPushBroadcast(payload);

    const envios = vi.mocked(webpush.sendNotification).mock.calls;
    expect(envios.map(([, , opciones]) => opciones?.timeout)).toEqual([
      10_000, 10_000,
    ]);
  });
});

describe("enviarPush: limpieza de suscripciones vencidas", () => {
  const claves = { p256dh: "p", auth: "a" };

  beforeEach(() => {
    vi.mocked(webpush.sendNotification).mockReset();
    deleteMany.mockClear();
  });

  it("U-128 borra solo las del 410 y del 404, no la que falló sin código", async () => {
    const fallos: Record<string, Error> = {
      "https://fcm.googleapis.com/lenta": new Error("Socket timeout"),
      "https://fcm.googleapis.com/410": Object.assign(new Error("Gone"), {
        statusCode: 410,
      }),
      "https://fcm.googleapis.com/404": Object.assign(new Error("Not Found"), {
        statusCode: 404,
      }),
    };
    vi.mocked(webpush.sendNotification).mockImplementation(async (sub) => {
      if (fallos[sub.endpoint]) throw fallos[sub.endpoint];
      return { statusCode: 201, body: "", headers: {} };
    });
    findMany.mockResolvedValue([
      { id: 1, endpoint: "https://fcm.googleapis.com/lenta", ...claves },
      { id: 2, endpoint: "https://fcm.googleapis.com/410", ...claves },
      { id: 3, endpoint: "https://fcm.googleapis.com/404", ...claves },
      { id: 4, endpoint: "https://fcm.googleapis.com/sale", ...claves },
    ]);

    await enviarPushBroadcast(payload);

    expect(webpush.sendNotification).toHaveBeenCalledTimes(4);
    expect(deleteMany.mock.calls).toEqual([
      [
        {
          where: {
            endpoint: {
              in: [
                "https://fcm.googleapis.com/410",
                "https://fcm.googleapis.com/404",
              ],
            },
          },
        },
      ],
    ]);
  });

  it("U-128 con una desconocida antes, borra la dirección que dio 410", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(webpush.sendNotification).mockRejectedValue(
      Object.assign(new Error("Gone"), { statusCode: 410 }),
    );
    findMany.mockResolvedValue([
      { id: 71, endpoint: "https://evil.com/x", ...claves },
      { id: 72, endpoint: "https://fcm.googleapis.com/410", ...claves },
    ]);

    await enviarPushBroadcast(payload);

    expect(deleteMany.mock.calls).toEqual([
      [{ where: { endpoint: { in: ["https://fcm.googleapis.com/410"] } } }],
    ]);
    warn.mockRestore();
  });
});
