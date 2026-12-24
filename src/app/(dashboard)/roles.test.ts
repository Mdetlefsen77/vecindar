import { beforeEach, describe, expect, it, vi } from "vitest";

const { consultas } = vi.hoisted(() => ({ consultas: [] as string[] }));

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
// Anota toda consulta que no sea la de la cuenta de la sesión (usuario 7).
vi.mock("@/lib/prisma/client", () => ({
  prisma: new Proxy(
    {},
    {
      get: (_, modelo: string) =>
        new Proxy(
          {},
          {
            get:
              (_, metodo: string) =>
              async (args?: { where?: { id?: number } }) => {
                const consulta = `${modelo}.${metodo}`;
                if (consulta === "usuario.findUnique" && args?.where?.id === 7)
                  return { verificado: true, pruebaHasta: null };
                consultas.push(consulta);
                throw new Error(`consulta: ${consulta}`);
              },
          },
        ),
    },
  ),
}));

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import Admin from "@/app/(dashboard)/admin/page";
import Cobranza from "@/app/(dashboard)/admin/cobranza/page";
import Encuesta from "@/app/(dashboard)/admin/encuesta/page";
import NotificacionesExternas from "@/app/(dashboard)/admin/notificaciones-externas/page";
import AdminOficios from "@/app/(dashboard)/admin/oficios/page";
import Usuarios from "@/app/(dashboard)/admin/usuarios/page";
import DetalleUsuario from "@/app/(dashboard)/admin/usuarios/[id]/page";
import EditarParte from "@/app/(dashboard)/partes/[id]/editar/page";
import NuevoParte from "@/app/(dashboard)/partes/nuevo/page";
import Reportes from "@/app/(dashboard)/reportes/page";
import ArchivoReportes from "@/app/(dashboard)/reportes/archivo/page";
import Seguridad from "@/app/(dashboard)/seguridad/page";

const ROLES = ["VECINO", "REFERENTE_MANZANA", "SEGURIDAD", "TESORERO", "ADMIN"];

const params = Promise.resolve({ id: "12" });
const searchParams = Promise.resolve({});

// ruta, página, roles que entran, destino del resto
const PAGINAS: [string, () => Promise<unknown>, string[], string][] = [
  ["/admin", () => Admin(), ["ADMIN"], "/"],
  ["/admin/usuarios", () => Usuarios({ searchParams }), ["ADMIN"], "/"],
  ["/admin/usuarios/[id]", () => DetalleUsuario({ params }), ["ADMIN"], "/"],
  [
    "/admin/notificaciones-externas",
    () => NotificacionesExternas(),
    ["ADMIN"],
    "/",
  ],
  ["/admin/oficios", () => AdminOficios(), ["ADMIN"], "/"],
  ["/admin/encuesta", () => Encuesta(), ["ADMIN"], "/"],
  [
    "/admin/cobranza",
    () => Cobranza({ searchParams }),
    ["ADMIN", "TESORERO"],
    "/",
  ],
  ["/seguridad", () => Seguridad(), ["ADMIN", "SEGURIDAD"], "/"],
  ["/reportes", () => Reportes({ searchParams }), ["ADMIN", "SEGURIDAD"], "/"],
  ["/reportes/archivo", () => ArchivoReportes(), ["ADMIN", "SEGURIDAD"], "/"],
  ["/partes/nuevo", () => NuevoParte(), ["ADMIN", "SEGURIDAD"], "/partes"],
  [
    "/partes/[id]/editar",
    () => EditarParte({ params }),
    ["ADMIN", "SEGURIDAD"],
    "/partes/12",
  ],
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe("páginas con rol, con una cuenta aprobada", () => {
  it.each(PAGINAS)(
    "I-480 %s manda afuera a los roles que no entran, sin consultar sus datos",
    async (_, pagina, permitidos, destino) => {
      const afuera = ROLES.filter((rol) => !permitidos.includes(rol));
      const resultado: Record<string, unknown> = {};

      for (const role of afuera) {
        vi.clearAllMocks();
        consultas.length = 0;
        vi.mocked(auth).mockResolvedValue({
          user: { id: "7", role },
        } as never);

        await pagina().catch(() => {});

        resultado[role] = {
          destinos: vi.mocked(redirect).mock.calls.map(([url]) => url),
          consultas: [...consultas],
        };
      }

      expect(resultado).toEqual(
        Object.fromEntries(
          afuera.map((rol) => [rol, { destinos: [destino], consultas: [] }]),
        ),
      );
    },
  );

  it.each(PAGINAS)(
    "I-480 %s deja pasar a los roles que entran, sin redirigir",
    async (_, pagina, permitidos) => {
      const resultado: Record<string, unknown> = {};

      for (const role of permitidos) {
        vi.clearAllMocks();
        vi.mocked(auth).mockResolvedValue({
          user: { id: "7", role },
        } as never);

        await pagina().catch(() => {});

        resultado[role] = vi.mocked(redirect).mock.calls.map(([url]) => url);
      }

      expect(resultado).toEqual(
        Object.fromEntries(permitidos.map((rol) => [rol, []])),
      );
    },
  );
});
