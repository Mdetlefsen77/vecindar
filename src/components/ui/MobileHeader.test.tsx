// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({ signOut: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
  usePathname: () => "/inicio",
}));
vi.mock("./PushNotificationToggle", () => ({ default: () => null }));

import MobileHeader from "./MobileHeader";

afterEach(cleanup);

describe("MobileHeader", () => {
  it("I-234 el botón 'Abrir menú de cuenta' mide w-12 h-12 y no w-9 ni h-9", () => {
    render(
      <MobileHeader userName="Ana" userEmail="ana@x.com" userRole="VECINO" />,
    );
    const boton = screen.getByRole("button", { name: "Abrir menú de cuenta" });
    expect(boton.classList.contains("w-12")).toBe(true);
    expect(boton.classList.contains("h-12")).toBe(true);
    expect(boton.classList.contains("w-9")).toBe(false);
    expect(boton.classList.contains("h-9")).toBe(false);
  });
});
