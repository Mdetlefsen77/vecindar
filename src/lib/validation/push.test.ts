import { describe, expect, it } from "vitest";

import {
  esServicioPushConocido,
  suscripcionPushSchema,
} from "@/lib/validation/push";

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

describe("esServicioPushConocido · rechazadas", () => {
  it.each([
    // esquema
    "http://fcm.googleapis.com/x",
    "xhttps://fcm.googleapis.com/x",
    " https://fcm.googleapis.com/x",
    "https:/fcm.googleapis.com/x",
    // hosts exactos
    "https://xfcm.googleapis.com/x",
    "https://a.fcm.googleapis.com/x",
    "https://fcm.googleapis.comx/x",
    "https://fcmxgoogleapis.com/x",
    "https://fcm.googleapisxcom/x",
    "https://xandroid.googleapis.com/x",
    "https://a.android.googleapis.com/x",
    "https://android.googleapis.comx/x",
    "https://androidxgoogleapis.com/x",
    "https://android.googleapisxcom/x",
    "https://xjmt17.google.com/x",
    "https://a.jmt17.google.com/x",
    "https://jmt17.google.comx/x",
    "https://jmt17xgoogle.com/x",
    "https://jmt17.googlexcom/x",
    "https://xupdates.push.services.mozilla.com/x",
    "https://a.updates.push.services.mozilla.com/x",
    "https://updates.push.services.mozilla.comx/x",
    "https://updatesxpush.services.mozilla.com/x",
    "https://updates.pushxservices.mozilla.com/x",
    "https://updates.push.servicesxmozilla.com/x",
    "https://updates.push.services.mozillaxcom/x",
    // autoridad
    "https://fcm.googleapis.com:443/x",
    "https://u:p@fcm.googleapis.com/x",
    "https://fcm.googleapis.com@evil.com/x",
    "https://evil.com\\@fcm.googleapis.com/x",
    "https://fcm.googleapis.com./x",
    // subdominios de Apple
    "https://push.apple.com/x",
    "https://.push.apple.com/x",
    "https://a..push.apple.com/x",
    "https://evilpush.apple.com/x",
    "https://webxpush.apple.com/x",
    "https://web.pushxapple.com/x",
    "https://web.push.applexcom/x",
    "https://web.push.apple.com.evil.com/x",
    // subdominios de Microsoft
    "https://notify.windows.com/x",
    "https://.notify.windows.com/x",
    "https://a..notify.windows.com/x",
    "https://evilnotify.windows.com/x",
    "https://wnsxnotify.windows.com/x",
    "https://wns.notifyxwindows.com/x",
    "https://wns.notify.windowsxcom/x",
    "https://wns.notify.windows.com.evil.com/x",
    // alfabeto de la etiqueta
    "https://evil.com/.push.apple.com/x",
    "https://evil.com?.push.apple.com/x",
    "https://evil.com#.push.apple.com/x",
    "https://evil.com:.push.apple.com/x",
    "https://evil.com@.push.apple.com/x",
    "https://evil.com;.push.apple.com/x",
    "https://a_b.push.apple.com/x",
    "https://WEB.push.apple.com/x",
    // ruta
    "https://fcm.googleapis.com",
    "https://fcm.googleapis.com/",
    "https://fcm.googleapis.com?x",
    "https://fcm.googleapis.com#x",
    "https://fcm.googleapis.com/a b",
    "https://fcm.googleapis.com/x\n",
    "https://fcm.googleapis.com/x\x7f",
    "https://fcm.googleapis.com/é",
  ])("U-124 · rechaza %j", (endpoint) => {
    expect(esServicioPushConocido(endpoint)).toBe(false);
  });
});

describe("esServicioPushConocido · alfabeto de la etiqueta", () => {
  it.each([
    " ",
    "!",
    '"',
    "#",
    "$",
    "%",
    "&",
    "'",
    "(",
    ")",
    "*",
    "+",
    ",",
    "/",
    ":",
    ";",
    "<",
    "=",
    ">",
    "?",
    "@",
    "[",
    "\\",
    "]",
    "^",
    "_",
    "`",
    "{",
    "|",
    "}",
    "~",
    "A",
    "Z",
  ])("U-129 · rechaza el carácter %j en la etiqueta", (caracter) => {
    expect(
      esServicioPushConocido(`https://evil.com${caracter}.push.apple.com/x`),
    ).toBe(false);
  });
});

describe("esServicioPushConocido · fuera del ASCII imprimible", () => {
  it.each([
    { caso: "un tabulador", caracter: "\t" },
    { caso: "un salto de línea", caracter: "\n" },
    { caso: "un DEL", caracter: "\x7f" },
    { caso: "una é", caracter: "é" },
  ])("U-132 · rechaza $caso en la etiqueta", ({ caracter }) => {
    expect(
      esServicioPushConocido(`https://evil.com${caracter}.push.apple.com/x`),
    ).toBe(false);
  });
});

describe("esServicioPushConocido · largo del host", () => {
  const apple = (largo: number) =>
    `${"a".repeat(largo - ".push.apple.com".length)}.push.apple.com`;
  const windows = (largo: number) =>
    `${"a".repeat(largo - ".notify.windows.com".length)}.notify.windows.com`;

  it.each([
    {
      caso: "Apple de 253",
      host: apple(253),
      largo: 253,
      ruta: "/x",
      acepta: true,
    },
    {
      caso: "Apple de 254",
      host: apple(254),
      largo: 254,
      ruta: "/x",
      acepta: false,
    },
    {
      caso: "Windows de 253",
      host: windows(253),
      largo: 253,
      ruta: "/x",
      acepta: true,
    },
    {
      caso: "Windows de 254",
      host: windows(254),
      largo: 254,
      ruta: "/x",
      acepta: false,
    },
    {
      caso: "258 con etiquetas cortas",
      host: `${"a.".repeat(122)}push.apple.com`,
      largo: 258,
      ruta: "/x",
      acepta: false,
    },
    {
      caso: "corto con una ruta larga",
      host: "web.push.apple.com",
      largo: 18,
      ruta: `/${"x".repeat(5000)}/`,
      acepta: true,
    },
  ])("U-131 · host $caso → $acepta", ({ host, largo, ruta, acepta }) => {
    expect(host).toHaveLength(largo);
    expect(esServicioPushConocido(`https://${host}${ruta}`)).toBe(acepta);
  });
});

describe("suscripcionPushSchema · largos máximos", () => {
  const direccion = (largo: number) =>
    "https://fcm.googleapis.com/".padEnd(largo, "x");

  it.each([
    { campo: "endpoint", largo: 2048, acepta: true },
    { campo: "endpoint", largo: 2049, acepta: false },
    { campo: "p256dh", largo: 256, acepta: true },
    { campo: "p256dh", largo: 257, acepta: false },
    { campo: "auth", largo: 64, acepta: true },
    { campo: "auth", largo: 65, acepta: false },
  ])("U-133 · $campo de $largo → $acepta", ({ campo, largo, acepta }) => {
    const valor = (nombre: string) =>
      nombre === campo ? "a".repeat(largo) : "a";
    const suscripcion = {
      endpoint: direccion(campo === "endpoint" ? largo : 28),
      keys: { p256dh: valor("p256dh"), auth: valor("auth") },
    };

    expect(suscripcionPushSchema.safeParse(suscripcion).success).toBe(acepta);
  });
});
