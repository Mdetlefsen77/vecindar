import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

const { consultas, leerCuenta } = vi.hoisted(() => ({
  consultas: [] as string[],
  leerCuenta: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((destino: string) => {
    throw new Error(`NEXT_REDIRECT ${destino}`);
  }),
}));
// Anota todas las consultas. Solo responde la búsqueda de un usuario (la de la
// cuenta); cualquier otra falla.
vi.mock("@/lib/prisma/client", () => ({
  prisma: new Proxy(
    {},
    {
      get: (_, modelo: string) =>
        new Proxy(
          {},
          {
            get: (_, metodo: string) => async () => {
              const consulta = `${modelo}.${metodo}`;
              consultas.push(consulta);
              if (consulta === "usuario.findUnique") return leerCuenta();
              throw new Error(`consulta: ${consulta}`);
            },
          },
        ),
    },
  ),
}));

import { auth } from "@/lib/auth";

const DASHBOARD = dirname(fileURLToPath(import.meta.url));

const ARCHIVOS = readdirSync(DASHBOARD, { recursive: true, encoding: "utf8" })
  .filter((archivo) => basename(archivo) === "page.tsx")
  .map((archivo) => [`/${dirname(archivo)}`, join(DASHBOARD, archivo)]);

const esCliente = ([, archivo]: string[]) =>
  readFileSync(archivo, "utf8").startsWith('"use client"');

const PAGINAS = ARCHIVOS.filter((pagina) => !esCliente(pagina));
const PAGINAS_CLIENTE = ARCHIVOS.filter(esCliente);

const BLOQUEADAS = [
  {
    cuenta: { verificado: false, pruebaHasta: null },
    destino: "/cuenta-no-aprobada",
  },
  {
    cuenta: { verificado: true, pruebaHasta: new Date("2000-01-01") },
    destino: "/prueba-finalizada",
  },
];

// Ejecuta la página (y su `generateMetadata`, si tiene) y devuelve con qué
// falló y qué consultó.
async function abrir(archivo: string, role: string) {
  consultas.length = 0;
  vi.mocked(auth).mockResolvedValue({ user: { id: "7", role } } as never);
  const { default: Pagina, generateMetadata } = await import(archivo);
  const props = {
    params: Promise.resolve({ id: "12" }),
    searchParams: Promise.resolve({}),
  };

  await generateMetadata?.(props);
  const error = await Pagina(props).then(
    () => "no falló",
    (e: Error) => e,
  );

  return { error, consultas: [...consultas] };
}

describe("páginas de servidor del dashboard", () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("sin red")));

  it("I-475 el recorrido incluye /mapa, /reportes y /admin/usuarios/[id]", () => {
    expect(PAGINAS.map(([ruta]) => ruta)).toEqual(
      expect.arrayContaining(["/mapa", "/reportes", "/admin/usuarios/[id]"]),
    );
  });

  // 20 s: el primer caso carga las páginas; si se corta, sigue de fondo y cambia los mocks del siguiente.
  it.each(PAGINAS)(
    "I-475 %s corta la cuenta bloqueada o que no se puede leer, sin consultar sus datos",
    async (_, archivo) => {
      for (const { cuenta, destino } of BLOQUEADAS) {
        leerCuenta.mockResolvedValue(cuenta);
        for (const role of ["ADMIN", "VECINO"]) {
          expect(await abrir(archivo, role), `${role} ${destino}`).toEqual({
            error: new Error(`NEXT_REDIRECT ${destino}`),
            consultas: ["usuario.findUnique"],
          });
        }
      }

      const caida = new Error("base caída");
      leerCuenta.mockRejectedValue(caida);
      const resultado = await abrir(archivo, "ADMIN");
      expect(resultado.error).toBe(caida);
      expect(resultado.consultas).toEqual(["usuario.findUnique"]);
    },
    20_000,
  );
});

describe("páginas cliente del dashboard", () => {
  it.each(PAGINAS_CLIENTE)(
    "I-476 %s no importa prisma ni la sesión del servidor",
    (_, archivo) => {
      expect(readFileSync(archivo, "utf8")).not.toMatch(
        /@\/lib\/(prisma|auth)/,
      );
    },
  );
});
