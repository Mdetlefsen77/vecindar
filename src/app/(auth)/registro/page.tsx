"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
  Description,
} from "@headlessui/react";
import { hrefConDestino } from "@/lib/destino-login";
import { AVISO_SUSCRIPCION } from "@/lib/prueba";
import { formatoPesos } from "@/lib/cobranza";
import {
  DESCUENTO_VECINO_INVITADO,
  MESES_DESCUENTO,
} from "@/lib/crecimiento/beneficios";

interface Lote {
  id: number;
  numero: string;
  calleFrente: string;
  manzana: { numero: string; zona: string };
}

// Banner "te invitó un vecino" — aparte para no forzar el resto de la página
// (que no depende de query params) a esperar el Suspense de useSearchParams.
function BannerInvitacion() {
  const searchParams = useSearchParams();
  if (searchParams.get("invitacion") !== "1") return null;
  return (
    <div className="rounded-xl bg-blue-50 border-2 border-blue-200 p-4 text-center space-y-1">
      <p className="text-base font-semibold text-blue-900">
        👋 Te invitó un vecino a sumarse a Vecindar
      </p>
      <p className="text-base text-blue-800">
        🎁 Tenés{" "}
        <strong>{formatoPesos(DESCUENTO_VECINO_INVITADO)} de descuento</strong>{" "}
        en tus {MESES_DESCUENTO} primeros aportes.
      </p>
    </div>
  );
}

// Contexto para quien llega desde un link externo (HU-05, CA-05.1) — mismo
// criterio de aislamiento que BannerInvitacion.
function BannerLlegadaExterna() {
  const searchParams = useSearchParams();
  if (!searchParams.get("callbackUrl")) return null;
  return (
    <div className="rounded-md bg-blue-50 border border-blue-200 p-3 text-center">
      <p className="text-sm text-blue-800">
        👋 Registrate para ver el detalle que buscabas en Vecindar, la app de
        seguridad y gestión de tu barrio.
      </p>
    </div>
  );
}

function useCallbackUrl(): string | null {
  return useSearchParams().get("callbackUrl");
}

function RegistroForm() {
  const router = useRouter();
  const callbackUrl = useCallbackUrl();

  // Campos del formulario
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmarPassword, setConfirmarPassword] = useState("");
  const [telefono, setTelefono] = useState("");
  const [loteId, setLoteId] = useState("");

  // Estado UI
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [loadingLotes, setLoadingLotes] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [origen, setOrigen] = useState("");
  useEffect(() => setOrigen(window.location.origin), []);

  // Cargar lotes disponibles
  useEffect(() => {
    fetch("/api/lotes?disponibles=true")
      .then((res) => res.json())
      .then((data) => setLotes(data.lotes ?? []))
      .catch(() => setError("No se pudieron cargar los lotes disponibles."))
      .finally(() => setLoadingLotes(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!nombre.trim() || !apellido.trim()) {
      setError("Nombre y apellido son obligatorios.");
      return;
    }

    if (password !== confirmarPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    if (!loteId) {
      setError("Debés seleccionar tu lote.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre,
          apellido,
          email,
          password,
          telefono,
          loteId,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Ocurrió un error. Intentá nuevamente.");
        return;
      }

      setSuccess(true);
    } catch {
      setError("Ocurrió un error de red. Intentá nuevamente.");
    } finally {
      setLoading(false);
    }
  };

  const hrefLogin = hrefConDestino("/login", callbackUrl, origen);

  return (
    <>
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8 bg-white p-8 rounded-xl shadow-lg">
          {/* Header */}
          <div>
            <h1 className="text-center text-4xl font-extrabold text-gray-900">
              Vecindar Univ 3
            </h1>
            <p className="mt-2 text-center text-sm text-gray-600">
              Registrate para unirte a tu barrio
            </p>
          </div>

          <Suspense fallback={null}>
            <BannerInvitacion />
          </Suspense>
          <Suspense fallback={null}>
            <BannerLlegadaExterna />
          </Suspense>

          {/* La app es paga: se avisa siempre, venga de donde venga. */}
          <div className="rounded-md bg-amber-50 border border-amber-200 p-3 text-center">
            <p className="text-sm text-amber-900">💳 {AVISO_SUSCRIPCION}</p>
          </div>

          {/* Formulario */}
          <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
            {error && (
              <div
                role="alert"
                className="rounded-md bg-red-50 p-4 border border-red-200"
              >
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}

            {/* Nombre */}
            <div>
              <label
                htmlFor="nombre"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Nombre <span className="text-red-500">*</span>
              </label>
              <input
                id="nombre"
                autoComplete="given-name"
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full px-3 py-2 min-h-[44px] text-base border border-gray-500 rounded-xl placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand focus:border-blue-500"
                placeholder="Juan"
              />
            </div>

            {/* Apellido */}
            <div>
              <label
                htmlFor="apellido"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Apellido <span className="text-red-500">*</span>
              </label>
              <input
                id="apellido"
                autoComplete="family-name"
                type="text"
                required
                value={apellido}
                onChange={(e) => setApellido(e.target.value)}
                className="w-full px-3 py-2 min-h-[44px] text-base border border-gray-500 rounded-xl placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand focus:border-blue-500"
                placeholder="García"
              />
            </div>

            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Email <span className="text-red-500">*</span>
              </label>
              <input
                id="email"
                autoComplete="email"
                inputMode="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 min-h-[44px] text-base border border-gray-500 rounded-xl placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand focus:border-blue-500"
                placeholder="tu@email.com"
              />
            </div>

            {/* Teléfono */}
            <div>
              <label
                htmlFor="telefono"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Teléfono{" "}
                <span className="text-gray-500 font-normal">(opcional)</span>
              </label>
              <input
                id="telefono"
                autoComplete="tel"
                type="tel"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                className="w-full px-3 py-2 min-h-[44px] text-base border border-gray-500 rounded-xl placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand focus:border-blue-500"
                placeholder="+54 351 000-0000"
              />
            </div>

            {/* Lote */}
            <div>
              <label
                htmlFor="lote"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Tu lote / unidad <span className="text-red-500">*</span>
              </label>
              {loadingLotes ? (
                <div className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-500 text-sm bg-gray-50">
                  Cargando lotes disponibles...
                </div>
              ) : lotes.length === 0 ? (
                <div className="w-full px-3 py-2 border border-yellow-300 rounded-md text-yellow-700 text-sm bg-yellow-50">
                  No hay lotes disponibles. Contactá al administrador.
                </div>
              ) : (
                <select
                  id="lote"
                  required
                  value={loteId}
                  onChange={(e) => setLoteId(e.target.value)}
                  className="w-full px-3 py-2 min-h-[44px] text-base border border-gray-500 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand focus:border-blue-500 bg-white"
                >
                  <option value="">Seleccioná tu lote...</option>
                  {lotes.map((lote) => (
                    <option key={lote.id} value={lote.id}>
                      Manzana {lote.manzana.numero} ({lote.manzana.zona}) — Lote{" "}
                      {lote.numero} · {lote.calleFrente}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Contraseña */}
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Contraseña <span className="text-red-500">*</span>
              </label>
              <input
                id="password"
                autoComplete="new-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 min-h-[44px] text-base border border-gray-500 rounded-xl placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand focus:border-blue-500"
                placeholder="Mínimo 6 caracteres"
              />
            </div>

            {/* Confirmar contraseña */}
            <div>
              <label
                htmlFor="confirmarPassword"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Confirmar contraseña <span className="text-red-500">*</span>
              </label>
              <input
                id="confirmarPassword"
                autoComplete="new-password"
                type="password"
                required
                value={confirmarPassword}
                onChange={(e) => setConfirmarPassword(e.target.value)}
                className="w-full px-3 py-2 min-h-[44px] text-base border border-gray-500 rounded-xl placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand focus:border-blue-500"
                placeholder="Repetí tu contraseña"
              />
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading || loadingLotes || lotes.length === 0}
              className="w-full flex justify-center py-2.5 px-4 min-h-[48px] border border-transparent rounded-xl text-sm font-medium text-white bg-brand hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? "Registrando..." : "Solicitar registro"}
            </button>

            <p className="text-center text-sm text-gray-600">
              ¿Ya tenés cuenta?{" "}
              <Link
                href={hrefLogin}
                className="text-blue-600 hover:text-blue-800 font-medium"
              >
                Iniciá sesión
              </Link>
            </p>
          </form>
        </div>
      </div>

      <Dialog
        open={success}
        onClose={() => router.push(hrefLogin)}
        className="relative z-50"
      >
        <DialogBackdrop className="fixed inset-0 bg-black/40" />
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <DialogPanel className="max-w-md w-full bg-white p-8 rounded-xl shadow-lg text-center space-y-6">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
              <svg
                className="w-8 h-8 text-green-600"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <DialogTitle className="text-2xl font-bold text-gray-900">
              ¡Cuenta creada con éxito!
            </DialogTitle>
            <Description className="text-gray-600">
              Tu cuenta está en estado de revisión para ser activada por el
              administrador. Podés intentar iniciar sesión más tarde para ver si
              ya fue aprobada. {AVISO_SUSCRIPCION}
            </Description>
            <button
              onClick={() => router.push(hrefLogin)}
              className="w-full py-2.5 px-4 min-h-[48px] bg-brand text-white rounded-xl hover:bg-blue-700 transition-colors font-medium"
            >
              Volver al inicio de sesión
            </button>
          </DialogPanel>
        </div>
      </Dialog>
    </>
  );
}

export default function RegistroPage() {
  return (
    <Suspense fallback={null}>
      <RegistroForm />
    </Suspense>
  );
}
