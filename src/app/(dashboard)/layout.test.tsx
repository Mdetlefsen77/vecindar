import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { Sidebar, MobileHeader, PruebaBanner } = vi.hoisted(() => ({
  Sidebar: vi.fn<(props: Record<string, unknown>) => null>(() => null),
  MobileHeader: vi.fn<(props: Record<string, unknown>) => null>(() => null),
  PruebaBanner: vi.fn<(props: Record<string, unknown>) => null>(() => null),
}));

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("@/lib/actividad", () => ({ registrarActividad: vi.fn() }));
vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    suscripcion: { findUnique: vi.fn() },
    usuario: { findUnique: vi.fn() },
  },
}));
vi.mock("@/components/ui/Sidebar", () => ({ default: Sidebar }));
vi.mock("@/components/ui/BottomNav", () => ({ default: () => null }));
vi.mock("@/components/ui/MobileHeader", () => ({ default: MobileHeader }));
vi.mock("@/components/ui/InstallPrompt", () => ({ default: () => null }));
vi.mock("@/components/ui/PushOptInBanner", () => ({ default: () => null }));
vi.mock("@/components/ui/CobranzaBanner", () => ({ default: () => null }));
vi.mock("@/components/ui/PruebaBanner", () => ({ default: PruebaBanner }));
vi.mock("@/components/ui/SosAlertListener", () => ({ default: () => null }));

import { redirect } from "next/navigation";
import { registrarActividad } from "@/lib/actividad";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma/client";
import DashboardLayout from "@/app/(dashboard)/layout";

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({
    user: { id: "7", name: "Ana", email: "ana@x.com", role: "VECINO" },
  } as never);
  vi.mocked(prisma.suscripcion.findUnique).mockResolvedValue(null as never);
});

describe("layout del dashboard", () => {
  it("I-79 redirige a /cuenta-no-aprobada si la cuenta tiene verificado: false", async () => {
    vi.mocked(prisma.usuario.findUnique).mockResolvedValue({
      pruebaHasta: null,
      verificado: false,
    } as never);

    await expect(DashboardLayout({ children: null })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(redirect).toHaveBeenCalledWith("/cuenta-no-aprobada");
  });

  it("I-80 con verificado: false y la prueba vencida redirige una sola vez, a /cuenta-no-aprobada", async () => {
    vi.mocked(prisma.usuario.findUnique).mockResolvedValue({
      pruebaHasta: new Date("2020-01-01T00:00:00Z"),
      verificado: false,
    } as never);

    await expect(DashboardLayout({ children: null })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(redirect).toHaveBeenCalledTimes(1);
    expect(redirect).toHaveBeenCalledWith("/cuenta-no-aprobada");
  });
});

describe("layout del dashboard con una cuenta aprobada", () => {
  it("I-86 con verificado: true muestra la página sin redirigir", async () => {
    vi.mocked(prisma.usuario.findUnique).mockResolvedValue({
      pruebaHasta: null,
      verificado: true,
    } as never);

    const res = await DashboardLayout({ children: null });

    expect(res).toBeTruthy();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("I-470 con la prueba vencida redirige a /prueba-finalizada", async () => {
    vi.mocked(prisma.usuario.findUnique).mockResolvedValue({
      pruebaHasta: new Date("2020-01-01T00:00:00Z"),
      verificado: true,
    } as never);

    await expect(DashboardLayout({ children: null })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(redirect).toHaveBeenCalledWith("/prueba-finalizada");
  });
});

describe("layout del dashboard con el menú", () => {
  it("I-100 pasa el rol de la sesión al Sidebar y al MobileHeader", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "7", name: "Ana", email: "ana@x.com", role: "ADMIN" },
    } as never);
    vi.mocked(prisma.usuario.findUnique).mockResolvedValue({
      pruebaHasta: null,
      verificado: true,
    } as never);

    renderToStaticMarkup(await DashboardLayout({ children: null }));

    expect(Sidebar.mock.calls[0][0]).toMatchObject({ userRole: "ADMIN" });
    expect(MobileHeader.mock.calls[0][0]).toMatchObject({ userRole: "ADMIN" });
  });
});

describe("layout del dashboard sin sesión y con la prueba por vencer", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("I-479 sin sesión redirige a /login", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);

    await expect(DashboardLayout({ children: null })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(redirect).toHaveBeenCalledWith("/login");
  });

  it("I-479 a 4 h 30 min de vencer muestra la página y el aviso dice 5 horas", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-24T12:00:00Z"));
    vi.mocked(prisma.usuario.findUnique).mockResolvedValue({
      pruebaHasta: new Date("2026-12-24T16:30:00Z"),
      verificado: true,
    } as never);

    renderToStaticMarkup(await DashboardLayout({ children: null }));

    expect(redirect).not.toHaveBeenCalled();
    expect(PruebaBanner.mock.calls[0][0]).toMatchObject({ horas: 5 });
  });
});

describe("layout del dashboard y la cuenta del usuario de la sesión", () => {
  // La cuenta existe solo para el id 23: con otro id no hay prueba ni bloqueo.
  function cuentaDelUsuario23(cuenta: {
    pruebaHasta: Date | null;
    verificado: boolean;
  }) {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "23", name: "Ana", email: "ana@x.com", role: "VECINO" },
    } as never);
    vi.mocked(prisma.usuario.findUnique).mockImplementation((async ({
      where,
    }: {
      where: { id: number };
    }) => (where.id === 23 ? cuenta : null)) as never);
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it("I-482 usa la prueba de esa cuenta y registra su actividad una vez", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-24T12:00:00Z"));
    cuentaDelUsuario23({
      pruebaHasta: new Date("2026-12-24T16:30:00Z"),
      verificado: true,
    });

    renderToStaticMarkup(await DashboardLayout({ children: null }));

    expect(PruebaBanner.mock.calls[0]?.[0]).toMatchObject({ horas: 5 });
    expect(registrarActividad).toHaveBeenCalledTimes(1);
    expect(registrarActividad).toHaveBeenCalledWith(23);
  });

  it("I-482 con la cuenta desaprobada no registra actividad", async () => {
    cuentaDelUsuario23({ pruebaHasta: null, verificado: false });

    await expect(DashboardLayout({ children: null })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(registrarActividad).not.toHaveBeenCalled();
  });
});
