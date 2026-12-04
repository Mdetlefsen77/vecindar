// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const push = vi.fn();
let query = "";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock("next-auth/react", () => ({
  signIn: vi.fn(async () => ({ error: undefined })),
}));

import LoginPage from "./page";

afterEach(() => {
  cleanup();
  push.mockClear();
});

async function enviar(q: string) {
  query = q;
  render(<LoginPage />);
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "vecino@test.com" },
  });
  fireEvent.change(screen.getByLabelText("Contraseña"), {
    target: { value: "secreta123" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
  await vi.waitFor(() => expect(push).toHaveBeenCalled());
}

describe("login · borde y placeholder de los campos", () => {
  it.each(["Email", "Contraseña"])(
    "I-248 · %s tiene border-gray-500 y placeholder-gray-500",
    (etiqueta) => {
      query = "";
      render(<LoginPage />);
      const clases = screen.getByLabelText(etiqueta).className.split(/\s+/);
      expect(clases).toContain("border-gray-500");
      expect(clases).toContain("placeholder-gray-500");
      expect(clases).not.toContain("border-gray-300");
      expect(clases).not.toContain("placeholder-gray-400");
    },
  );
});

describe("login · destino tras iniciar sesión", () => {
  it("I-131 · un callbackUrl externo va a /inicio", async () => {
    await enviar("callbackUrl=" + encodeURIComponent("https://otro.sitio"));
    expect(push).toHaveBeenCalledWith("/inicio");
  });

  it("I-133 · el link de registro no lleva un callbackUrl externo y sí uno interno", async () => {
    query = "callbackUrl=" + encodeURIComponent("https://otro.sitio");
    render(<LoginPage />);
    expect(screen.getByText("Registrate aquí").getAttribute("href")).toBe(
      "/registro",
    );
    cleanup();

    query = "callbackUrl=" + encodeURIComponent("/incidentes/12");
    render(<LoginPage />);
    await vi.waitFor(() =>
      expect(screen.getByText("Registrate aquí").getAttribute("href")).toBe(
        "/registro?callbackUrl=%2Fincidentes%2F12",
      ),
    );
  });

  it("I-132 · una ruta del sitio con query y # se respeta entera", async () => {
    await enviar(
      "callbackUrl=" + encodeURIComponent("/incidentes/12?desde=wa#detalle"),
    );
    expect(push).toHaveBeenCalledWith("/incidentes/12?desde=wa#detalle");
  });

  it("I-135 · sin callbackUrl va a /inicio", async () => {
    await enviar("");
    expect(push).toHaveBeenCalledWith("/inicio");
  });
});
