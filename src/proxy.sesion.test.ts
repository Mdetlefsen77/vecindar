import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { encode } from "next-auth/jwt";

// El proxy lee la cuenta de la base; acá solo importa la cookie (ver HU-46).
vi.mock("@/lib/prisma/client", () => ({
  prisma: { usuario: { findUnique: vi.fn() } },
}));

// Sin mock de next-auth/jwt: usa el getToken real (ver HU-13).
import { proxy } from "./proxy";

const SECRET = "secreto-de-prueba-HU-13";

// Emitido con next-auth 5.0.0-beta.30 antes de actualizar (sub "u1", sal
// __Secure-authjs.session-token, vence en 2126). No regenerarlo: representa
// una sesión abierta con la versión anterior (HU-48).
const TOKEN_BETA_30 =
  "eyJhbGciOiJkaXIiLCJlbmMiOiJBMjU2Q0JDLUhTNTEyIiwia2lkIjoiWUxremIzQ21nYWxYX1cxSGZ2bVRmSkpEc0ZiRXZKbGxTai1MZ2ZvOU1YdG1RdF9pX3RxeEk5Qy1MQXhGX2V4cFZXaEpRenFmY21NYWhzc25FaUVFaFEifQ..cbyzFuBQDKwNrgaegCsgrg.BQPtK0I_WxTtbAzg9XYr9m9SC74sooOz1uy3TtbpHiRAxKPKANX-fRCz6VgV42bhaFUsr4k7m532xI7-tyVci53Smmy92Fk98OJMXeftVrfIU4aSW16SrKX_GWUrTVfb.7v68U1XvHv8DF5To60rxDRA9lNQVG8W7QgljiunJYWo";

function token(salt: string) {
  return encode({ token: { sub: "u1" }, secret: SECRET, salt });
}

describe("proxy · cookie de sesión según el protocolo (getToken real)", () => {
  beforeEach(() => {
    vi.stubEnv("AUTH_SECRET", SECRET);
    vi.stubEnv("AUTH_URL", "");
    vi.stubEnv("NEXTAUTH_URL", "");
    delete process.env.AUTH_URL;
    delete process.env.NEXTAUTH_URL;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("U-65 · sin AUTH_URL ni NEXTAUTH_URL, https con __Secure-authjs.session-token válida no redirige", async () => {
    const nombre = "__Secure-authjs.session-token";
    const req = new NextRequest("https://vecindar.test/inicio", {
      headers: { cookie: `${nombre}=${await token(nombre)}` },
    });

    const res = await proxy(req);

    expect(res.headers.get("location")).toBeNull();
    expect(res.status).toBe(200);
  });

  it("U-69 · sin AUTH_URL ni NEXTAUTH_URL, http con x-forwarded-proto https y __Secure-authjs.session-token válida no redirige", async () => {
    const nombre = "__Secure-authjs.session-token";
    const req = new NextRequest("http://vecindar.test/inicio", {
      headers: {
        "x-forwarded-proto": "https",
        cookie: `${nombre}=${await token(nombre)}`,
      },
    });

    const res = await proxy(req);

    expect(res.headers.get("location")).toBeNull();
    expect(res.status).toBe(200);
  });

  it("U-66 · con AUTH_URL http, https con authjs.session-token válida no redirige", async () => {
    vi.stubEnv("AUTH_URL", "http://vecindar.test");
    const nombre = "authjs.session-token";
    const req = new NextRequest("https://vecindar.test/inicio", {
      headers: { cookie: `${nombre}=${await token(nombre)}` },
    });

    const res = await proxy(req);

    expect(res.headers.get("location")).toBeNull();
    expect(res.status).toBe(200);
  });

  it("U-67 · con NEXTAUTH_URL http y sin AUTH_URL, https con authjs.session-token válida no redirige", async () => {
    vi.stubEnv("NEXTAUTH_URL", "http://vecindar.test");
    const nombre = "authjs.session-token";
    const req = new NextRequest("https://vecindar.test/inicio", {
      headers: { cookie: `${nombre}=${await token(nombre)}` },
    });

    const res = await proxy(req);

    expect(res.headers.get("location")).toBeNull();
    expect(res.status).toBe(200);
  });

  it("U-74 · con AUTH_URL https, http con x-forwarded-proto http y __Secure-authjs.session-token válida no redirige", async () => {
    vi.stubEnv("AUTH_URL", "https://vecindar.test");
    const nombre = "__Secure-authjs.session-token";
    const req = new NextRequest("http://vecindar.test/inicio", {
      headers: {
        "x-forwarded-proto": "http",
        cookie: `${nombre}=${await token(nombre)}`,
      },
    });

    const res = await proxy(req);

    expect(res.headers.get("location")).toBeNull();
    expect(res.status).toBe(200);
  });

  it("U-73 · con AUTH_URL http y NEXTAUTH_URL https, https con authjs.session-token válida no redirige", async () => {
    vi.stubEnv("AUTH_URL", "http://vecindar.test");
    vi.stubEnv("NEXTAUTH_URL", "https://vecindar.test");
    const nombre = "authjs.session-token";
    const req = new NextRequest("https://vecindar.test/inicio", {
      headers: { cookie: `${nombre}=${await token(nombre)}` },
    });

    const res = await proxy(req);

    expect(res.headers.get("location")).toBeNull();
    expect(res.status).toBe(200);
  });

  it("U-68 · sin AUTH_URL ni NEXTAUTH_URL, https con solo authjs.session-token válida redirige a /login y /login no redirige", async () => {
    const nombre = "authjs.session-token";
    const cookie = `${nombre}=${await token(nombre)}`;

    const inicio = await proxy(
      new NextRequest("https://vecindar.test/inicio", { headers: { cookie } }),
    );
    const login = await proxy(
      new NextRequest("https://vecindar.test/login", { headers: { cookie } }),
    );

    expect(inicio.headers.get("location")).toBe(
      "https://vecindar.test/login?callbackUrl=%2Finicio",
    );
    expect(login.headers.get("location")).toBeNull();
    expect(login.status).toBe(200);
  });

  it("U-72 · sin AUTH_URL ni NEXTAUTH_URL, http con x-forwarded-proto http y authjs.session-token válida no redirige", async () => {
    const nombre = "authjs.session-token";
    const req = new NextRequest("http://vecindar.test/inicio", {
      headers: {
        "x-forwarded-proto": "http",
        cookie: `${nombre}=${await token(nombre)}`,
      },
    });

    const res = await proxy(req);

    expect(res.headers.get("location")).toBeNull();
    expect(res.status).toBe(200);
  });

  it.each(["https,http", "ftp"])(
    "U-134 · sin AUTH_URL ni NEXTAUTH_URL, con x-forwarded-proto %s y authjs.session-token válida no falla ni redirige",
    async (protocolo) => {
      const nombre = "authjs.session-token";
      const req = new NextRequest("http://vecindar.test/inicio", {
        headers: {
          "x-forwarded-proto": protocolo,
          cookie: `${nombre}=${await token(nombre)}`,
        },
      });

      const res = await proxy(req);

      expect(res.headers.get("location")).toBeNull();
      expect(res.status).toBe(200);
    },
  );

  it("U-70 · sin AUTH_URL ni NEXTAUTH_URL, https con __Secure-authjs.session-token emitida con la sal de la otra cookie redirige a /login", async () => {
    const req = new NextRequest("https://vecindar.test/inicio", {
      headers: {
        cookie: `__Secure-authjs.session-token=${await token("authjs.session-token")}`,
      },
    });

    const res = await proxy(req);

    expect(res.headers.get("location")).toBe(
      "https://vecindar.test/login?callbackUrl=%2Finicio",
    );
  });

  it("U-71 · sin AUTH_URL ni NEXTAUTH_URL, https con __Secure-authjs.session-token=cualquiera redirige a /login", async () => {
    const req = new NextRequest("https://vecindar.test/inicio", {
      headers: { cookie: "__Secure-authjs.session-token=cualquiera" },
    });

    const res = await proxy(req);

    expect(res.headers.get("location")).toBe(
      "https://vecindar.test/login?callbackUrl=%2Finicio",
    );
  });

  it("I-473 · con un token de sesión emitido por next-auth beta.30, /inicio no redirige", async () => {
    const req = new NextRequest("https://vecindar.test/inicio", {
      headers: {
        cookie: `__Secure-authjs.session-token=${TOKEN_BETA_30}`,
      },
    });

    const res = await proxy(req);

    expect(res.headers.get("location")).toBeNull();
    expect(res.status).toBe(200);
  });

  it("I-472 · sin cookie y con Authorization: Bearer %, /mapa redirige a /login con su callbackUrl", async () => {
    const req = new NextRequest("https://vecindar.test/mapa", {
      headers: { authorization: "Bearer %" },
    });

    const res = await proxy(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "https://vecindar.test/login?callbackUrl=%2Fmapa",
    );
  });
});
