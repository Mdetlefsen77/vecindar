import { describe, expect, it } from "vitest";

import { esServicioPushConocido } from "@/lib/validation/push";

describe("esServicioPushConocido", () => {
  it.each([
    "https://fcm.googleapis.com/x",
    "https://android.googleapis.com/x",
    "https://jmt17.google.com/x",
    "https://updates.push.services.mozilla.com/x",
    "https://web.push.apple.com/x",
    "https://wns2-by3p.notify.windows.com/x",
    "https://a.b.push.apple.com/x",
    "https://a.b.notify.windows.com/x",
    "https://az09-.push.apple.com/x",
    "https://fcm.googleapis.com/!:%?=~",
  ])("U-123 · acepta %s", (endpoint) => {
    expect(esServicioPushConocido(endpoint)).toBe(true);
  });
});
