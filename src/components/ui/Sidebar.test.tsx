// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({ signOut: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
  usePathname: () => "/inicio",
}));
vi.mock("./PushNotificationToggle", () => ({ default: () => null }));

import Sidebar from "./Sidebar";

afterEach(cleanup);

describe("Sidebar", () => {
  it.each([
    ["VECINO", "Vecino"],
    ["REFERENTE_MANZANA", "Referente de manzana"],
    ["SEGURIDAD", "Guardia"],
    ["TESORERO", "Tesorería"],
    ["ADMIN", "Administración"],
  ])(
    "I-237 en el pie de usuario, %s se ve como '%s' y no como el enum",
    (rol, etiqueta) => {
      render(<Sidebar userName="Ana" userEmail="ana@x.com" userRole={rol} />);
      const pie = screen.getByText("ana@x.com").closest("div.border-t");
      expect(pie).not.toBeNull();
      const dentro = within(pie as HTMLElement);
      expect(dentro.getByText(etiqueta)).toBeTruthy();
      expect(dentro.queryByText(rol)).toBeNull();
    },
  );
});
