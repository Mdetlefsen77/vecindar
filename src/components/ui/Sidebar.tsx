"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import PushNotificationToggle from "./PushNotificationToggle";
import IconoSeccion from "./IconoSeccion";
import { SECCIONES, type Seccion } from "@/lib/secciones";
import { ETIQUETA_ROL } from "@/lib/usuarios";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  /** Si se define, el ítem solo se muestra a estos roles. Sin definir = todos. */
  roles?: string[];
  /** Sección del barrio: toma su color (ver src/lib/secciones.ts). */
  seccion?: Seccion;
  /** Accesos de cuenta y gestión: van en el grupo "Tu cuenta". */
  cuenta?: boolean;
}

function itemSeccion(seccion: Seccion, label?: string): NavItem {
  return {
    href: SECCIONES[seccion].href,
    label: label ?? SECCIONES[seccion].label,
    icon: <IconoSeccion nombre={seccion} />,
    seccion,
  };
}

const HomeIcon = () => (
  <svg
    aria-hidden="true"
    className="w-6 h-6"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={1.8}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
    />
  </svg>
);
const SosIcon = () => (
  <svg
    aria-hidden="true"
    className="w-6 h-6"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={1.8}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
    />
  </svg>
);
const LogoutIcon = () => (
  <svg
    aria-hidden="true"
    className="w-5 h-5"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={1.8}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
    />
  </svg>
);

// Mismo orden que los accesos de Inicio: lo que cambia todos los días primero.
const NAV_ITEMS: NavItem[] = [
  { href: "/inicio", label: "Inicio", icon: <HomeIcon /> },
  { href: "/panico", label: "SOS", icon: <SosIcon /> },
  itemSeccion("avisos"),
  itemSeccion("incidentes"),
  itemSeccion("mapa"),
  itemSeccion("requerimientos"),
  itemSeccion("mascotas"),
  itemSeccion("oficios"),
  itemSeccion("partes", "Partes de guardia"),
  {
    href: "/mi-suscripcion",
    cuenta: true,
    label: "Mi suscripción",
    icon: <IconoSeccion nombre="suscripcion" />,
  },
  {
    href: "/seguridad",
    cuenta: true,
    label: "Panel de Seguridad",
    icon: <IconoSeccion nombre="seguridad" />,
    roles: ["SEGURIDAD"],
  },
  {
    href: "/admin/cobranza",
    cuenta: true,
    label: "Cobranza",
    icon: <IconoSeccion nombre="cobranza" />,
    roles: ["TESORERO"],
  },
  {
    href: "/reportes",
    cuenta: true,
    label: "Reportes",
    icon: <IconoSeccion nombre="reportes" />,
    roles: ["ADMIN", "SEGURIDAD"],
  },
  {
    href: "/admin",
    cuenta: true,
    label: "Administración",
    icon: <IconoSeccion nombre="admin" />,
    roles: ["ADMIN"],
  },
];

interface SidebarProps {
  userName: string;
  userRole: string;
  userEmail: string;
}

export default function Sidebar({
  userName,
  userRole,
  userEmail,
}: SidebarProps) {
  const pathname = usePathname();

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.roles || item.roles.includes(userRole),
  );

  const renderItem = (item: NavItem) => {
    const isActive =
      pathname === item.href || pathname.startsWith(item.href + "/");
    const isSos = item.href === "/panico";

    if (isSos) {
      return (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive ? "page" : undefined}
          className={`flex items-center gap-3 px-4 py-3 rounded-xl text-base font-semibold transition-all min-h-[48px] ${
            isActive
              ? "bg-red-600 text-white"
              : "bg-red-50 text-red-700 hover:bg-red-100 border border-red-200"
          }`}
        >
          <span>{item.icon}</span>
          <span>{item.label}</span>
        </Link>
      );
    }

    const estilo = item.seccion ? SECCIONES[item.seccion] : null;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={isActive ? "page" : undefined}
        className={`flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium transition-all min-h-[48px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 ${
          isActive
            ? `border font-semibold ${estilo?.activo ?? "bg-gray-100 text-gray-900 border-gray-300"}`
            : "border border-transparent text-gray-700 hover:bg-gray-100 hover:text-gray-900"
        }`}
      >
        <span
          className={
            estilo ? estilo.texto : isActive ? "text-gray-700" : "text-gray-500"
          }
        >
          {item.icon}
        </span>
        <span>{item.label}</span>
      </Link>
    );
  };

  return (
    <aside className="hidden md:flex md:flex-col md:w-64 md:fixed md:inset-y-0 bg-white border-r border-gray-200 z-40 print:hidden">
      {/* Logo */}
      <div className="flex items-center h-16 px-6 border-b border-gray-200 flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-brand rounded-lg flex items-center justify-center flex-shrink-0">
            <span className="text-white text-sm font-black tracking-tight">
              V
            </span>
          </div>
          <span className="text-xl font-bold text-brand">Vecindar</span>
        </div>
      </div>

      {/* Nav links */}
      <nav
        aria-label="Navegación principal"
        className="flex-1 px-4 py-4 space-y-1.5 overflow-y-auto"
      >
        {visibleItems.filter((item) => !item.cuenta).map(renderItem)}
        <div
          role="group"
          aria-labelledby="grupo-cuenta-rotulo"
          className="border-t border-gray-200 pt-3 space-y-1.5"
        >
          <p
            id="grupo-cuenta-rotulo"
            className="px-4 text-sm font-semibold text-gray-600"
          >
            Tu cuenta
          </p>
          {visibleItems.filter((item) => item.cuenta).map(renderItem)}
        </div>
      </nav>

      {/* Footer con usuario */}
      <div className="px-4 py-4 border-t border-gray-200 flex-shrink-0">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
            <span className="text-blue-700 font-semibold text-base">
              {userName?.charAt(0)?.toUpperCase() ?? "?"}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-base font-medium text-gray-900 truncate">
              {userName}
            </p>
            <p className="text-sm text-gray-600 truncate">{userEmail}</p>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full border border-blue-100">
            {ETIQUETA_ROL[userRole]}
          </span>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="flex items-center gap-1.5 text-sm text-gray-700 hover:text-blue-600 transition-colors py-1"
          >
            <LogoutIcon />
            Salir
          </button>
        </div>
        <div className="mt-3">
          <PushNotificationToggle />
        </div>
      </div>
    </aside>
  );
}
