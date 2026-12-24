// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import PushNotificationToggle from "@/components/ui/PushNotificationToggle";
import PushOptInBanner from "@/components/ui/PushOptInBanner";

/** Navegador que soporta push, por defecto todavía sin suscripción. */
function simularNavegador(previa: { toJSON: () => object } | null = null) {
  const pushManager = {
    getSubscription: vi.fn(async () => previa),
    subscribe: vi.fn(async () => ({ toJSON: () => ({}) })),
  };
  const registration = { pushManager };
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {
      register: vi.fn(async () => registration),
      ready: Promise.resolve(registration),
    },
  });
  vi.stubGlobal("PushManager", class {});
  vi.stubGlobal("Notification", { permission: "default" });
  // El cartel de inicio solo sale con la app instalada.
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
}

/** El servidor entrega la clave y responde `respuesta` al registrar. */
function simularServidor(respuesta: () => Response | Promise<Response>) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url === "/api/push/vapid-public-key"
        ? Response.json({ publicKey: "AAAA" })
        : respuesta(),
    ),
  );
}

beforeEach(() => {
  simularNavegador();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

const rechazo = () =>
  Response.json(
    { error: "Se rechazó el dispositivo de prueba." },
    { status: 400 },
  );
const mensaje = "No se pudo activar: Se rechazó el dispositivo de prueba.";

describe("activar notificaciones · el servidor rechaza el registro", () => {
  it("I-492 · el botón muestra el error del servidor y sigue en 'Activar notificaciones'", async () => {
    simularServidor(rechazo);
    render(<PushNotificationToggle />);

    fireEvent.click(
      screen.getByRole("button", { name: /Activar notificaciones$/ }),
    );

    expect(await screen.findByText(mensaje)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /Activar notificaciones$/ }),
    ).toBeTruthy();
  });

  it("I-492 · el cartel de inicio muestra el error del servidor y sigue en 'Activar'", async () => {
    simularServidor(rechazo);
    render(<PushOptInBanner />);

    fireEvent.click(screen.getByRole("button", { name: "Activar" }));

    expect(await screen.findByText(mensaje)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Activar" })).toBeTruthy();
  });

  it.each([
    ["el botón", PushNotificationToggle, /Activar notificaciones$/],
    ["el cartel de inicio", PushOptInBanner, "Activar"],
  ])(
    "I-500 · en %s el error se anuncia como alerta",
    async (_caso, Componente, boton) => {
      simularServidor(rechazo);
      render(<Componente />);

      fireEvent.click(screen.getByRole("button", { name: boton }));

      expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    },
  );

  it.each([
    [
      "un 500 sin JSON",
      () => new Response("Internal Server Error", { status: 500 }),
    ],
    ["un 400 sin `error`", () => Response.json({}, { status: 400 })],
  ])("I-493 · con %s pide probar de nuevo", async (_caso, respuesta) => {
    simularServidor(respuesta);
    render(<PushNotificationToggle />);

    fireEvent.click(
      screen.getByRole("button", { name: /Activar notificaciones$/ }),
    );

    expect(
      await screen.findByText("No se pudo activar: Probá de nuevo en un rato."),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /Activar notificaciones$/ }),
    ).toBeTruthy();
  });
});

describe("activar notificaciones · el servidor acepta el registro", () => {
  it("I-498 · con un 201 queda en 'Notificaciones activas', sin error", async () => {
    simularServidor(() => Response.json({}, { status: 201 }));
    render(<PushNotificationToggle />);

    fireEvent.click(
      screen.getByRole("button", { name: /Activar notificaciones$/ }),
    );

    expect(
      await screen.findByRole("button", { name: "Notificaciones activas" }),
    ).toBeTruthy();
    expect(screen.queryByText(/No se pudo activar/)).toBeNull();
  });
});

describe("al abrir con el dispositivo ya suscripto en el navegador", () => {
  it("I-494 · si el servidor responde 400, el botón muestra 'Activar notificaciones'", async () => {
    simularNavegador({ toJSON: () => ({}) });
    let responder!: (res: Response) => void;
    const retenida = new Promise<Response>((resolve) => {
      responder = resolve;
    });
    simularServidor(() => retenida);
    render(<PushNotificationToggle />);
    await screen.findByRole("button", { name: "Notificaciones activas" });

    responder(rechazo());

    expect(
      await screen.findByRole("button", { name: /Activar notificaciones$/ }),
    ).toBeTruthy();
  });

  it.each([
    ["un 201", () => Response.json({}, { status: 201 })],
    ["un 401", () => Response.json({}, { status: 401 })],
    ["un 500", () => new Response("Internal Server Error", { status: 500 })],
    [
      "sin conexión",
      (): Response => {
        throw new TypeError("Failed to fetch");
      },
    ],
  ])(
    "I-499 · con %s sigue en 'Notificaciones activas'",
    async (_caso, respuesta) => {
      simularNavegador({ toJSON: () => ({}) });
      let soltar!: () => void;
      const retenida = new Promise<void>((resolve) => {
        soltar = resolve;
      });
      simularServidor(async () => {
        await retenida;
        return respuesta();
      });
      render(<PushNotificationToggle />);
      await screen.findByRole("button", { name: "Notificaciones activas" });

      await act(async () => soltar());

      expect(
        screen.getByRole("button", { name: "Notificaciones activas" }),
      ).toBeTruthy();
    },
  );
});
