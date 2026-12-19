import { describe, expect, it } from "vitest";
import {
  plantillaAviso,
  plantillaClima,
  plantillaIncidente,
  plantillaMascota,
  plantillaRequerimiento,
  type AutorPlantilla,
} from "./plantillas";

const autor: AutorPlantilla = {
  nombre: "Ana",
  apellido: "Pérez",
  ocultarNombreEnPublicacionExterna: false,
};

function lineaDetalle(detalle: string | null): string {
  const mensaje = plantillaAviso(
    autor,
    {
      emoji: "💡",
      tipo: "Corte de luz",
      ubicacion: "calle K esq. 3",
      detalle,
      vencimiento: "Vence hoy a las 18:00",
    },
    "https://vecindar.test/avisos",
  );
  return mensaje.split("\n")[3];
}

describe("plantillaAviso · adelanto del detalle", () => {
  it("U-47 · con más de 5 palabras corta en la quinta y agrega …", () => {
    expect(lineaDetalle("uno dos tres cuatro cinco seis")).toBe(
      "uno dos tres cuatro cinco…",
    );
  });

  it("U-48 · con exactamente 5 palabras sale completo, sin …", () => {
    expect(lineaDetalle("uno dos tres cuatro cinco")).toBe(
      "uno dos tres cuatro cinco",
    );
  });

  it("U-49 · une con un espacio simple palabras separadas por espacios dobles, saltos y tabs", () => {
    expect(lineaDetalle("Hay  un\nauto sospechoso\ten la esquina")).toBe(
      "Hay un auto sospechoso en…",
    );
  });

  it("U-50 · un detalle corto con salto de línea sale en una sola línea, sin …", () => {
    expect(lineaDetalle("Corte de\nluz")).toBe("Corte de luz");
  });

  it("U-53 · los espacios al principio y el salto al final no dejan huecos en la línea", () => {
    expect(lineaDetalle("  Corte de luz\n")).toBe("Corte de luz");
  });
});

describe("plantillaAviso · mensaje completo", () => {
  const aviso = {
    emoji: "💡",
    tipo: "Corte de luz",
    ubicacion: "calle K esq. 3",
    vencimiento: "Vence hoy a las 18:00",
  };
  const link = "https://vecindar.test/avisos";

  it("U-51 · sin detalle el mensaje queda como siempre, sin línea extra", () => {
    expect(plantillaAviso(autor, { ...aviso, detalle: null }, link)).toBe(
      "💡 AVISO DEL BARRIO: CORTE DE LUZ\n\n📍 *calle K esq. 3*\n\nAvisó Ana P. · vence hoy a las 18:00\n\nSi ya se resolvió, avisá en Vecindar 👉 https://vecindar.test/avisos",
    );
  });

  it("U-57 · un detalle de solo espacios y saltos es como no tener detalle, sin línea vacía", () => {
    expect(plantillaAviso(autor, { ...aviso, detalle: "  \n " }, link)).toBe(
      "💡 AVISO DEL BARRIO: CORTE DE LUZ\n\n📍 *calle K esq. 3*\n\nAvisó Ana P. · vence hoy a las 18:00\n\nSi ya se resolvió, avisá en Vecindar 👉 https://vecindar.test/avisos",
    );
  });

  it("U-52 · con detalle corto el mensaje completo es el de siempre", () => {
    expect(
      plantillaAviso(autor, { ...aviso, detalle: "Vuelve a la tarde" }, link),
    ).toBe(
      "💡 AVISO DEL BARRIO: CORTE DE LUZ\n\n📍 *calle K esq. 3*\nVuelve a la tarde\n\nAvisó Ana P. · vence hoy a las 18:00\n\nSi ya se resolvió, avisá en Vecindar 👉 https://vecindar.test/avisos",
    );
  });
});

describe("plantillaIncidente · adelanto de la descripción", () => {
  const linkInc = "https://vecindar.test/incidentes";

  it("U-54 · con 6 palabras el mensaje lleva 5 y … entre el autor y el link", () => {
    expect(
      plantillaIncidente(autor, "uno dos tres cuatro cinco seis", linkInc),
    ).toBe(
      "🚨 NUEVO INCIDENTE\n\nAna P. reportó un incidente de seguridad en el barrio.\n\nuno dos tres cuatro cinco…\n\nVer detalle 👉 https://vecindar.test/incidentes",
    );
  });

  it("U-55 · con salto de línea, tab y espacio doble sale en una línea y sin …", () => {
    const mensaje = plantillaIncidente(
      autor,
      "Ruidos\nfuertes en\t la esquina",
      linkInc,
    );
    expect(mensaje.split("\n")[4]).toBe("Ruidos fuertes en la esquina");
  });

  it("U-56 · con descripción de solo espacios el mensaje es el de siempre", () => {
    expect(plantillaIncidente(autor, "  \n ", linkInc)).toBe(
      "🚨 NUEVO INCIDENTE\n\nAna P. reportó un incidente de seguridad en el barrio.\n\nVer detalle 👉 https://vecindar.test/incidentes",
    );
  });
});

describe("plantillaRequerimiento · adelanto de la descripción", () => {
  const linkReq = "https://vecindar.test/requerimientos";

  it("U-58 · con 6 palabras el mensaje lleva 5 y … entre el autor y el link", () => {
    expect(
      plantillaRequerimiento(
        autor,
        "ILUMINACION",
        "uno dos tres cuatro cinco seis",
        linkReq,
      ),
    ).toBe(
      "📋 NUEVO PEDIDO\n\nAna P. cargó un pedido de Iluminación.\n\nuno dos tres cuatro cinco…\n\nVer detalle 👉 https://vecindar.test/requerimientos",
    );
  });

  it("U-61 · con una descripción de solo espacios y saltos no deja línea vacía", () => {
    expect(plantillaRequerimiento(autor, "ILUMINACION", "  \n ", linkReq)).toBe(
      "📋 NUEVO PEDIDO\n\nAna P. cargó un pedido de Iluminación.\n\nVer detalle 👉 https://vecindar.test/requerimientos",
    );
  });

  it('U-63 · con categoría OTRO la línea del autor no lleva " de …"', () => {
    const msg = plantillaRequerimiento(
      autor,
      "OTRO",
      "arreglar el cerco",
      linkReq,
    );
    expect(msg.split("\n\n")[1]).toBe("Ana P. cargó un pedido.");
  });
});

describe("plantillaMascota · adelanto de la descripción", () => {
  const linkMasc = "https://vecindar.test/mascotas";

  it("U-59 · perdida con 6 palabras lleva 5 y … entre el autor y el link", () => {
    expect(
      plantillaMascota(
        autor,
        "PERDIDA",
        "uno dos tres cuatro cinco seis",
        linkMasc,
      ),
    ).toBe(
      "🐕 MASCOTA PERDIDA\n\nAna P. publicó la búsqueda de una mascota.\n\nuno dos tres cuatro cinco…\n\nVer detalle 👉 https://vecindar.test/mascotas",
    );
  });

  it("U-60 · encontrada con 5 palabras normaliza espacios y no lleva …", () => {
    const msg = plantillaMascota(
      autor,
      "ENCONTRADA",
      "Gato\nblanco en\t la vereda",
      linkMasc,
    );
    expect(msg.split("\n\n")[2]).toBe("Gato blanco en la vereda");
  });

  it("U-64 · encontrada lleva su encabezado y su línea del autor", () => {
    expect(
      plantillaMascota(autor, "ENCONTRADA", "gato blanco", linkMasc),
    ).toMatch(
      /^🐾 MASCOTA ENCONTRADA\n\nAna P\. avisó que encontró una mascota\.\n\n/,
    );
  });

  it.each(["", "  \n "])(
    "U-62 · con la descripción %j el mensaje es el de siempre, sin párrafo",
    (descripcion) => {
      expect(plantillaMascota(autor, "PERDIDA", descripcion, linkMasc)).toBe(
        "🐕 MASCOTA PERDIDA\n\nAna P. publicó la búsqueda de una mascota.\n\nVer detalle 👉 https://vecindar.test/mascotas",
      );
    },
  );
});

describe("plantillaClima · mensaje completo", () => {
  const reporte = { emoji: "🧊", tipo: "Granizo", hace: "hace 5 min" };
  const link = "https://vecindar.test/r/abc";

  it("U-60 · sin detalle: tipo, quién, hace cuánto y el link, sin línea vacía extra", () => {
    expect(plantillaClima(autor, { ...reporte, detalle: null }, link)).toBe(
      "🧊 REPORTE DEL CLIMA: GRANIZO\n\nReportó Ana P. · hace 5 min\n\nMirá las fotos y dónde es en Vecindar 👉 https://vecindar.test/r/abc",
    );
  });

  it("U-61 · con detalle largo lleva las 5 primeras palabras y …", () => {
    expect(
      plantillaClima(
        autor,
        { ...reporte, detalle: "Piedras chicas sobre la calle K y la 3" },
        link,
      ),
    ).toBe(
      "🧊 REPORTE DEL CLIMA: GRANIZO\n\nPiedras chicas sobre la calle…\n\nReportó Ana P. · hace 5 min\n\nMirá las fotos y dónde es en Vecindar 👉 https://vecindar.test/r/abc",
    );
  });

  it("U-62 · si el autor ocultó su nombre dice Un vecino", () => {
    expect(
      plantillaClima(
        { ...autor, ocultarNombreEnPublicacionExterna: true },
        { ...reporte, detalle: null },
        link,
      ),
    ).toContain("Reportó Un vecino · hace 5 min");
  });
});
