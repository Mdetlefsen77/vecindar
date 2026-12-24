// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import L from "leaflet";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import type { PinClima } from "@/components/clima/MapaReportes";
import ReportesClimaLayer from "@/components/map/ReportesClimaLayer";

let map: L.Map;

beforeEach(() => {
  vi.setSystemTime(new Date("2026-12-23T18:00:00-03:00"));
  const contenedor = document.body.appendChild(document.createElement("div"));
  map = L.map(contenedor).setView([-31.3, -64.2], 16);
});

afterEach(() => {
  cleanup();
  map.remove();
  document.body.innerHTML = "";
  vi.useRealTimers();
});

function pin(datos: Partial<PinClima>): PinClima {
  return {
    id: 1,
    tipo: "GRANIZO",
    detalle: null,
    imagenes: [],
    latitud: -31.3,
    longitud: -64.2,
    createdAt: new Date("2026-12-23T17:55:00-03:00"),
    ...datos,
  };
}

function marcadores() {
  const encontrados: L.Marker[] = [];
  map.eachLayer((capa) => {
    if (capa instanceof L.Marker) encontrados.push(capa);
  });
  return encontrados.map((m) => ({
    punto: [m.getLatLng().lat, m.getLatLng().lng],
    emoji: m.getElement()?.textContent?.trim(),
    title: m.getElement()?.title,
  }));
}

// Del atributo, porque jsdom no conoce todas las propiedades de CSS.
function estilos(elemento: Element) {
  return Object.fromEntries(
    (elemento.getAttribute("style") ?? "").split(";").map((d) => d.split(":")),
  );
}

// Columnas en las que quedan repartidas las fotos; sin grilla es una sola.
function columnasDe(img: Element | undefined) {
  if (!img) return undefined;
  const rejilla = estilos(img.closest("a")!.parentElement!);
  if (rejilla.display !== "grid") return 1;
  return Number(
    rejilla["grid-template-columns"].match(/^repeat\((\d),1fr\)$/)?.[1],
  );
}

describe("ReportesClimaLayer", () => {
  it("I-435 un marcador por reporte en su punto, con el emoji y el title de su tipo", () => {
    render(
      <ReportesClimaLayer
        map={map}
        reportes={[
          pin({ id: 1, tipo: "GRANIZO", latitud: -31.301, longitud: -64.201 }),
          pin({
            id: 2,
            tipo: "LLUVIA_FUERTE",
            latitud: -31.302,
            longitud: -64.202,
          }),
          pin({
            id: 3,
            tipo: "VIENTO_FUERTE",
            latitud: -31.303,
            longitud: -64.203,
          }),
          pin({
            id: 4,
            tipo: "CALLE_ANEGADA",
            latitud: -31.304,
            longitud: -64.204,
          }),
        ]}
      />,
    );

    expect(marcadores()).toEqual([
      { punto: [-31.301, -64.201], emoji: "🧊", title: "Reporte: Granizo" },
      {
        punto: [-31.302, -64.202],
        emoji: "🌧️",
        title: "Reporte: Lluvia fuerte",
      },
      {
        punto: [-31.303, -64.203],
        emoji: "💨",
        title: "Reporte: Viento fuerte",
      },
      {
        punto: [-31.304, -64.204],
        emoji: "🌊",
        title: "Reporte: Calle anegada",
      },
    ]);
  });

  it("I-436 el clic en un marcador abre el globo de ese reporte, y antes no hay ninguno", () => {
    render(
      <ReportesClimaLayer
        map={map}
        reportes={[
          pin({
            id: 1,
            tipo: "LLUVIA_FUERTE",
            detalle: "Baja mucha agua",
            latitud: -31.301,
            createdAt: new Date("2026-12-23T16:00:00-03:00"),
          }),
          pin({
            id: 2,
            tipo: "GRANIZO",
            detalle: "Piedras chicas",
            latitud: -31.302,
          }),
        ]}
      />,
    );
    const contenedor = map.getContainer();

    expect(contenedor.querySelector(".leaflet-popup")).toBeNull();

    fireEvent.click(contenedor.querySelector('[title="Reporte: Granizo"]')!);

    const globo = contenedor.querySelector(".leaflet-popup-content")!;
    expect(globo.textContent).toContain("🧊");
    expect(globo.textContent).toContain("Granizo");
    expect(globo.textContent).toContain("Piedras chicas");
    expect(globo.textContent).toContain("hace 5 min");
    expect(globo.textContent).not.toMatch(
      /🌧️|Lluvia fuerte|Baja mucha agua|hace 2 h/,
    );
  });

  it.each([
    ["sin detalle", null, [["hace 5 min", ""]]],
    [
      "de 300 caracteres",
      `${"a".repeat(299)}z`,
      [
        [`${"a".repeat(299)}z`, "pre-line"],
        ["hace 5 min", ""],
      ],
    ],
    [
      "de dos líneas",
      "Piedras chicas\nen la plaza",
      [
        ["Piedras chicas\nen la plaza", "pre-line"],
        ["hace 5 min", ""],
      ],
    ],
  ])(
    "I-437 los párrafos del globo con un detalle %s",
    (_, detalle, parrafos) => {
      render(<ReportesClimaLayer map={map} reportes={[pin({ detalle })]} />);
      const contenedor = map.getContainer();

      fireEvent.click(contenedor.querySelector('[title="Reporte: Granizo"]')!);

      expect(
        Array.from(
          contenedor.querySelectorAll<HTMLElement>(".leaflet-popup-content p"),
          (p) => [p.textContent, p.style.whiteSpace],
        ),
      ).toEqual(parrafos);
    },
  );

  it("I-438 al volver a abrir el globo, hace cuánto se calcula de nuevo", () => {
    render(<ReportesClimaLayer map={map} reportes={[pin({})]} />);
    const contenedor = map.getContainer();
    const marcador = contenedor.querySelector('[title="Reporte: Granizo"]')!;
    const globo = () =>
      contenedor.querySelector(".leaflet-popup-content")!.textContent;

    fireEvent.click(marcador);
    expect(globo()).toContain("hace 5 min");
    fireEvent.click(contenedor.querySelector(".leaflet-popup-close-button")!);

    vi.setSystemTime(new Date("2026-12-23T18:10:00-03:00"));
    fireEvent.click(marcador);

    expect(globo()).toContain("hace 15 min");
  });

  const A = "https://x.supabase.co/a.jpg";
  const B = "https://x.supabase.co/b.jpg";
  const C = "https://x.supabase.co/c.jpg";

  it.each([
    ["ninguna foto", [], undefined, []],
    ["una foto", [A], 1, [[A, "Foto del reporte: Granizo", "16/9"]]],
    [
      "dos fotos",
      [A, B],
      2,
      [
        [A, "Foto 1 de 2 del reporte: Granizo", "1"],
        [B, "Foto 2 de 2 del reporte: Granizo", "1"],
      ],
    ],
    [
      "tres fotos",
      [A, B, C],
      3,
      [
        [A, "Foto 1 de 3 del reporte: Granizo", "1"],
        [B, "Foto 2 de 3 del reporte: Granizo", "1"],
        [C, "Foto 3 de 3 del reporte: Granizo", "1"],
      ],
    ],
  ])("I-439 el globo con %s", (_, imagenes, columnas, fotos) => {
    render(<ReportesClimaLayer map={map} reportes={[pin({ imagenes })]} />);
    const contenedor = map.getContainer();

    fireEvent.click(contenedor.querySelector('[title="Reporte: Granizo"]')!);

    const imgs = Array.from(
      contenedor.querySelectorAll(".leaflet-popup-content img"),
    );
    expect(
      imgs.map((img) => {
        const enlace = img.closest("a");
        return {
          src: img.getAttribute("src"),
          alt: img.getAttribute("alt"),
          proporcion: estilos(img)["aspect-ratio"],
          ajuste: estilos(img)["object-fit"],
          href: enlace?.getAttribute("href"),
          target: enlace?.getAttribute("target"),
          rel: enlace?.getAttribute("rel"),
        };
      }),
    ).toEqual(
      fotos.map(([url, alt, proporcion]) => ({
        src: url,
        alt,
        proporcion,
        ajuste: "cover",
        href: url,
        target: "_blank",
        rel: "noopener noreferrer",
      })),
    );
    expect(columnasDe(imgs[0])).toBe(columnas);
  });

  const INYECCION = "<img src=x onerror=alert(1)>";

  it.each([
    ["un detalle con una etiqueta", INYECCION, [], [INYECCION], [], []],
    [
      "un detalle con & y comillas",
      'Tom & "Jerry"',
      [],
      ['Tom & "Jerry"'],
      [],
      [],
    ],
    [
      "una URL de foto que cierra el atributo",
      null,
      ['https://x.supabase.co/a.jpg" onerror="alert(1)'],
      [],
      [false],
      [["href", "target", "rel"]],
    ],
  ])(
    "I-440 el globo no ejecuta %s",
    (_, detalle, imagenes, textos, imgsConOnerror, atributosDeEnlaces) => {
      render(
        <ReportesClimaLayer
          map={map}
          reportes={[pin({ detalle, imagenes })]}
        />,
      );
      const contenedor = map.getContainer();

      fireEvent.click(contenedor.querySelector('[title="Reporte: Granizo"]')!);

      const todos = (selector: string) =>
        Array.from(
          contenedor.querySelectorAll(`.leaflet-popup-content ${selector}`),
        );
      expect(todos("p").map((p) => p.textContent)).toEqual([
        ...textos,
        "hace 5 min",
      ]);
      expect(todos("img").map((img) => img.hasAttribute("onerror"))).toEqual(
        imgsConOnerror,
      );
      expect(todos("a").map((a) => a.getAttributeNames())).toEqual(
        atributosDeEnlaces,
      );
    },
  );

  it("I-441 al cambiar los reportes y al desmontar, no quedan marcadores viejos", () => {
    const dos = [pin({ id: 1 }), pin({ id: 2, latitud: -31.302 })];
    const { rerender, unmount } = render(
      <ReportesClimaLayer map={map} reportes={dos} />,
    );

    rerender(<ReportesClimaLayer map={map} reportes={[dos[1]]} />);
    expect(marcadores()).toHaveLength(1);

    unmount();
    expect(marcadores()).toHaveLength(0);
  });

  it.each([
    ["más alto que un mapa de 360 px", 360, 1000, "300px", true],
    ["más alto que un mapa de 600 px", 600, 1000, "540px", true],
    ["que entra en el mapa", 360, 200, "", false],
  ])("I-455 el globo %s", (_, altoMapa, altoGlobo, alto, conScroll) => {
    // jsdom no calcula tamaños: se miden a mano el mapa y el texto del globo.
    Object.defineProperty(map.getContainer(), "clientHeight", {
      value: altoMapa,
    });
    map.invalidateSize();
    const medida = vi
      .spyOn(HTMLElement.prototype, "offsetHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.classList.contains("leaflet-popup-content") ? altoGlobo : 0;
      });
    onTestFinished(() => medida.mockRestore());
    render(<ReportesClimaLayer map={map} reportes={[pin({})]} />);
    const contenedor = map.getContainer();

    fireEvent.click(contenedor.querySelector('[title="Reporte: Granizo"]')!);

    const globo = contenedor.querySelector<HTMLElement>(
      ".leaflet-popup-content",
    )!;
    expect(globo.style.height).toBe(alto);
    expect(globo.classList.contains("leaflet-popup-scrolled")).toBe(conScroll);
  });

  it.each([
    ["de 600 px con fotos anchas", 600, 1000, 240],
    ["de 600 px con poco texto", 600, 0, 240],
    ["de 326 px con fotos anchas", 326, 1000, 234],
    ["de 326 px con poco texto", 326, 0, 234],
    ["de 286 px con fotos anchas", 286, 1000, 194],
  ])(
    "I-458 el globo en un mapa %s",
    async (_, anchoMapa, anchoNatural, ancho) => {
      // jsdom no calcula tamaños: se miden a mano el mapa, el texto y el globo,
      // que suma al texto 12 px de margen y 1 de relleno por lado.
      Object.defineProperties(map.getContainer(), {
        clientWidth: { value: anchoMapa },
        clientHeight: { value: 360 },
      });
      map.invalidateSize();
      const medida = vi
        .spyOn(HTMLElement.prototype, "offsetWidth", "get")
        .mockImplementation(function (this: HTMLElement) {
          if (this.classList.contains("leaflet-popup-content")) {
            return anchoNatural;
          }
          const texto = this.querySelector<HTMLElement>(
            ".leaflet-popup-content",
          );
          return texto ? parseInt(texto.style.width) + 26 : 0;
        });
      onTestFinished(() => medida.mockRestore());
      render(<ReportesClimaLayer map={map} reportes={[pin({})]} />);
      const contenedor = map.getContainer();

      // Con el reloj fijo, la animación del desplazamiento no avanza.
      vi.useRealTimers();
      fireEvent.click(contenedor.querySelector('[title="Reporte: Granizo"]')!);

      const globo = contenedor.querySelector<HTMLElement>(".leaflet-popup")!;
      // Leaflet le suma 1 px al ancho que se le pide.
      expect(
        globo.querySelector<HTMLElement>(".leaflet-popup-content")!.style.width,
      ).toBe(`${ancho + 1}px`);
      await vi.waitFor(() =>
        expect(
          L.DomUtil.getPosition(map.getPane("mapPane")!).x +
            L.DomUtil.getPosition(globo).x +
            parseFloat(globo.style.left),
        ).toBeGreaterThanOrEqual(60),
      );
    },
  );

  it("I-460 el globo se ancla 22 px arriba del centro del marcador", () => {
    render(<ReportesClimaLayer map={map} reportes={[pin({})]} />);
    const contenedor = map.getContainer();
    const marcador = contenedor.querySelector<HTMLElement>(
      ".leaflet-marker-icon",
    )!;

    fireEvent.click(marcador);

    const globo = contenedor.querySelector<HTMLElement>(".leaflet-popup")!;
    const base =
      L.DomUtil.getPosition(globo).y - parseFloat(globo.style.bottom);
    // Leaflet baja todos los globos 7 px respecto de su ancla.
    expect(base - L.DomUtil.getPosition(marcador).y).toBe(-22 + 7);
  });

  it("I-457 el emoji del marcador va oculto para el lector de pantalla, que dice el title", () => {
    render(<ReportesClimaLayer map={map} reportes={[pin({})]} />);

    const marcador = map
      .getContainer()
      .querySelector<HTMLElement>(".leaflet-marker-icon")!;

    expect(marcador.querySelector('[aria-hidden="true"]')?.textContent).toBe(
      "🧊",
    );
    expect(marcador.title).toBe("Reporte: Granizo");
  });
});
