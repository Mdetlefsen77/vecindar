# Backlog · Vecindar

HU-01..05: clima en el inicio. HU-06 en adelante: pendientes de `pendientes.md`, por tandas (tanda 1: HU-06..09; tanda 2: HU-10..12; tanda 3: HU-13..18). HU-19..28: tanda 4, arreglos de UX/UI del relevamiento del 2026-12-01. HU-29..31: tanda 5. HU-32..43: tanda 6, estética de cuenta y encuesta, módulo de clima y El Niño. HU-44: alertas del SMN. HU-45: falla parcial del SMN contra la vigencia (pendiente de HU-44).

## Decisiones del MVP
**Clima (HU-01..05)**
- **Recurso:** el clima de Córdoba, solo lectura. No se guarda en la base de datos.
- **Fuente:** Open-Meteo (`api.open-meteo.com`), gratis y sin API key. Se consulta desde el servidor con caché de Next (`revalidate`) para no llamar al servicio en cada visita.
- **Ubicación:** coordenadas fijas del barrio en Córdoba. El valor exacto se decide en `/story HU-01`.
- **Dónde se ve:** tarjeta arriba de todo en `/inicio` (`src/app/(dashboard)/inicio/page.tsx`). Tiene que poder leerse sin esfuerzo: texto grande y estado del cielo con palabra + ícono (ver diseño para usuarios grandes).
- **Stack:** el de `## Proyecto` en `CLAUDE.md`. No hay tests todavía: la HU-01 monta el runner (vitest sugerido).
- **Si el servicio falla:** el inicio carga igual, sin la tarjeta o con un texto neutro. Nunca un error.

**Tanda 1 de pendientes (HU-06..09)**
- **Recurso:** la sesión de cada cuenta (estado de aprobación y rol), el workflow que dispara el recordatorio de parte y la página pública del Wrapped.
- **Sesión:** sigue siendo JWT de 90 días; lo que cambia es que la aprobación y el rol se leen de la base en cada petición en vez de confiar en el token. Cómo (callback `jwt`, layout, `requireSession`) se decide en `/story`.
- **Wrapped:** sigue pública a propósito (nivel difusión, para compartir); solo se acota a los años con datos.
- **Recordatorio de parte:** lo dispara GitHub Actions (Vercel Hobby solo admite crons diarios); el workflow ya está escrito en la rama `feat/oficios-seguridad`.
- **Stack:** el de `## Proyecto` en `CLAUDE.md`.

**Tanda 2 de pendientes (HU-10..12)** · M-9 de `pendientes.md`, propuesta del guardia (2026-11-16)
- **Recurso:** el texto que se comparte por WhatsApp desde la app (`src/lib/notificaciones-externas/plantillas.ts`). No cambia la base ni la vista previa del link (Open Graph).
- **Adelanto:** el detalle se corta en palabra entera y sigue con "…"; si el texto ya es corto, va completo y sin "…"; sin detalle, el mensaje queda como hoy. La misma regla para las cuatro plantillas. Cuántas palabras (el guardia propuso 2; se sugirió 4 o 5) se decide en `/story HU-10`.
- **Orden:** HU-10 recorta el aviso, que ya comparte el detalle; HU-11 y HU-12 agregan el adelanto donde hoy no hay descripción. Eso cambia la regla actual de las plantillas ("nunca descripción", `docs/proposal-whatsapp-bridge.md`): sale texto escrito por un vecino fuera de la app.

**Tanda 3 de pendientes (HU-13..18)** · S-4, S-3 y M-8 de `pendientes.md`, y el corte por estado de `## Notas` (2026-11-20)
- **Recurso:** la cookie de sesión que lee el proxy (`src/proxy.ts`), el destino después del login y el registro (`callbackUrl`), el `POST /api/notificaciones-externas/compartir` según el estado del evento, y una encuesta nueva dentro de la app.
- **Sesión con https (HU-13):** el proxy tiene que encontrar la sesión con el nombre de cookie que emite Auth.js en https (`__Secure-authjs.session-token`) y seguir encontrándola con http en local. Primero se comprueba qué pasa hoy en producción (`/story HU-13`).
- **Destino después del login (HU-14):** `callbackUrl` solo se usa si es una ruta interna del sitio; si no, se va a `/inicio`.
- **Compartir según el estado (HU-15):** lo cerrado no se comparte. Incidente `RESUELTO` o `FALSA_ALARMA`, pedido `RESUELTO` o `CERRADO` y mascota resuelta (`estado: false`) → `409` con un mensaje claro, y la app no ofrece el botón (decisión del navigator, 2026-11-20).
- **Encuesta (HU-16..18):** la propuesta de M-8 en `pendientes.md` (5 preguntas fijas en código, una respuesta por vecino y por ronda, resultados sin nombres). Se parte en responder, cuándo aparece y resultados para el admin (decisión del navigator, 2026-11-20). La persistencia es una tabla nueva en PostgreSQL con Prisma (receta de endpoint de `CLAUDE.md`).
- **Stack:** el de `## Proyecto` en `CLAUDE.md`.

**Tanda 4 · UX/UI (HU-19..28)** · relevamiento del agente `ux` de odd-harness (2026-12-01), sobre `main` en `b85cb48`
- **Recurso:** el marcado y las clases de Tailwind de las pantallas. No cambia la API, la base ni los textos de negocio.
- **Fuente:** el relevamiento está en `docs/ux/relevamiento-2026-12-01.md`, pero `docs/` está en el `.gitignore` (línea 46): no se versiona. Por eso cada historia nombra sus hallazgos (UX-n) con `archivo:línea` y la propuesta. Los contrastes se midieron con `odd-contraste` sobre la paleta de Tailwind 4.2.1 (`node_modules/tailwindcss/theme.css`).
- **Alcance:** los 19 hallazgos, de prioridad alta (UX-1..12) y media (UX-13..19) (navigator, 2026-12-01).
- **Corte:** por pantalla o flujo, para que cada historia se pruebe sola; el SOS primero (navigator, 2026-12-01). Un hallazgo que aparece en varias pantallas se reparte en la historia de cada una.
- **Reglas:** las de UI de `## Proyecto`: público mayor, un color por sección (`src/lib/secciones.ts`) y rojo solo para emergencias. Mínimos de referencia: texto 4.5:1 (WCAG 1.4.3), bordes y foco 3:1 (1.4.11), objetivos de 48×48 px y texto de lectura de 14 px o más.
- **Propuestas:** las del relevamiento son el punto de partida; el valor final se decide en `/story` de cada historia.
- **Stack:** el de `## Proyecto` en `CLAUDE.md`. Todas son `UI: sí`.

**Tanda 5 · fotos en avisos y comentarios en incidentes (HU-29..31)** · pedido del navigator (2026-12-05)
- **Recurso:** las fotos de un aviso (hoy una sola, `Aviso.imagen`) y los comentarios de un incidente (hoy no tiene). Los pedidos ya tienen comentarios en lista simple con push al autor (`POST /api/requerimientos/[id]/comentarios`): son el modelo a seguir.
- **Fotos en avisos:** hasta 3 por aviso, con la misma subida de fotos que ya usa el formulario (`ImageUpload`). Los avisos que ya existen con una foto se siguen viendo. Cómo se guardan (cambio en el esquema y migración) se decide en `/story HU-29`.
- **Comentarios en incidentes:** lista simple, uno debajo del otro, como en pedidos (navigator, 2026-12-05). Comenta cualquiera que pueda ver el incidente: un vecino solo los que son `visibleVecinos`; seguridad y admin, todos (navigator, 2026-12-05). Al autor le llega un push si comenta otro, como en pedidos.
- **Persistencia:** PostgreSQL con Prisma, con la receta de endpoint de `CLAUDE.md`.
- **Stack:** el de `## Proyecto` en `CLAUDE.md`.

**Tanda 6 · estética de cuenta y encuesta, módulo de clima y El Niño (HU-32..43)** · pedido del navigator (2026-12-08)
- **Recurso:** los accesos que no son secciones del barrio (Mi suscripción, Panel de Seguridad, Cobranza, Reportes, Administración) en la barra lateral, el menú de cuenta del celular y `/mas`; la pantalla `/admin/encuesta`; la página `/clima`; los reportes de clima de los vecinos (nuevos); y una sección nueva "El Niño".
- **Estética (HU-32..35):** salen del relevamiento del agente `ux` del 2026-12-08 sobre `main` en `4ce37be` (UX-1..13 de ese relevamiento, citados con `archivo:línea` en cada historia). Los accesos de cuenta y gestión quedan **grises a propósito**, con chip `bg-gray-100 text-gray-700` como hoy en `/mas`, porque no son secciones del barrio y la regla es "un color = una sección" (navigator, 2026-12-08). Lo que cambia es que cada uno tenga **un solo ícono y un solo rótulo** en los tres lugares, y que la barra lateral los separe del barrio.
- **Clima (HU-36..40):** sigue saliendo de Open-Meteo, sin API key, con caché de Next; los datos del servicio no se guardan. Qué variables exactas se muestran se decide en `/story`. Lo nuevo que sí se guarda son los **reportes de los vecinos**: tipo (lluvia fuerte, granizo, viento…, la lista se decide en `/story`), detalle, foto y un punto en el mapa, con la subida de fotos de avisos (`ImageUpload`) y el selector de ubicación de incidentes (`SelectorUbicacionLazy`). Un reporte se ve **24 horas** y después deja de mostrarse, como los avisos que vencen (navigator, 2026-12-08). Cada reporte manda un push **a todos los vecinos aprobados, como mucho uno cada 30 minutos por tipo**, para que una misma tormenta no mande diez pushes (navigator, 2026-12-08).
- **El Niño (HU-41..43):** sección nueva con su color en `src/lib/secciones.ts` (cuál se decide en `/story HU-41`; ni rojo ni uno ya usado). **Solo el admin publica** notas: noticias, información de interés y precauciones ante inundaciones; los vecinos las leen (navigator, 2026-12-08). La mochila de emergencia es contenido fijo de la sección.
- **Persistencia:** PostgreSQL con Prisma, con la receta de endpoint de `CLAUDE.md`.
- **Stack:** el de `## Proyecto` en `CLAUDE.md`.

**Alertas del SMN (HU-44)** · pedido del navigator (2026-12-21); las alertas del SMN dejan de estar fuera de alcance
- **Recurso:** las alertas oficiales vigentes que alcanzan al barrio, solo lectura. No se guardan en la base.
- **Fuente:** feed CAP público del SMN (`https://ssl.smn.gob.ar/CAP/AR.php`), sin clave, licencia CC BY 4.0 con atribución. Detalle, reglas y mediciones en la sección 4 de `docs/especificaci_n_t_cnica_m_dulo_de_clima_y_granizo_vecindar.md` (local, `docs/` no se versiona).
- **Ubicación:** `BARRIO_CENTER` dentro del polígono de la alerta, sin PostGIS.
- **Orden sugerido:** después de HU-39 y HU-40.
- **Stack:** el de `## Proyecto` en `CLAUDE.md`.

**Fuera de alcance:** otras ciudades o ubicación por GPS de cada vecino, historial del clima, radar o mapas meteorológicos, configuración de la tarjeta por vecino, guardar datos del clima en la base. De la tanda 1: cerrar sesiones activas a mano o listar dispositivos, acortar los 90 días de la sesión, poner login al Wrapped, mover el recordatorio de parte a otro scheduler. De la tanda 2: los partes de turno (`mensajeParte` sigue completo), la vista previa del link, los oficios, el número de palabras por tipo o configurable. De la tanda 3: cambiar el nombre o la duración de la cookie de sesión, una lista de dominios externos permitidos en `callbackUrl`, ocultar del link compartido (`/r/…`) lo que se cerró después de compartirlo, el editor de encuestas para el admin, votaciones del barrio, exportar los resultados de la encuesta, preguntar por el uso de las secciones (sale de `VistaSeccion`). De la tanda 4: las "Ideas" del relevamiento (texto secundario a 7:1 con `gray-600`, bajar el peso de "Invitá a un vecino", los colores de las etiquetas de incidentes, el color de selección en avisos), los componentes compartidos `Boton` y `Campo`, las pantallas que el relevamiento no revisó (resto del admin, reportes, mapa, detalle de oficios, pedidos y mascotas, `mi-suscripcion`, partes, clima, seguridad) y la regresión visual automática. De la tanda 5: hilos o respuestas a un comentario (en pedidos o incidentes), editar o borrar comentarios, fotos dentro de los comentarios, comentarios en avisos o mascotas, más de 3 fotos por aviso. De la tanda 6: un color propio para cada acceso de cuenta o gestión, los emojis del panel `/admin` y el chip en los títulos de las pantallas de destino (`/mi-suscripcion`, `/seguridad`, `/reportes`, `/admin`), la diferencia entre rondas y plegar rondas viejas en la encuesta, guardar o graficar datos de Open-Meteo, radar, comentar o confirmar un reporte de clima, editar o borrar un reporte (salvo que lo pida `/story`), notas de El Niño escritas por vecinos o referentes, comentarios en las notas, push por cada nota nueva de El Niño. De HU-44: push de las alertas del SMN, dibujar sus polígonos en un mapa, un índice propio de granizo, rayos o nubes por satélite, silencio nocturno de las push.

## ✅ HU-01 · Clima actual en el inicio
Como **vecino** quiero **ver arriba del inicio la temperatura actual y si está soleado, nublado, lloviendo, etc.** para **saber cómo está el día sin salir de la app**.
- Arriba de todo en `/inicio` aparece una tarjeta con la temperatura actual en °C, sin decimales, y el estado del cielo en castellano (Despejado, Parcialmente nublado, Nublado, Niebla, Llovizna, Lluvia, Tormenta, etc.) con su ícono.
- Los datos salen de Open-Meteo para las coordenadas del barrio y se reutilizan por un tiempo fijo, sin pedirlos en cada visita.
- Si Open-Meteo falla o tarda demasiado, `/inicio` responde 200 igual, con el resto de las secciones y sin error visible.
- Incluye el andamiaje: runner de tests instalado, script `npm test` y el primer test en verde.

## ✅ HU-02 · Máxima, mínima y lluvia de hoy
Como **vecino** quiero **ver en la tarjeta la máxima y la mínima del día y la probabilidad de lluvia** para **planear el día (ropa, riego, salir o no)**.
- La tarjeta muestra la máxima y la mínima de hoy en °C y la probabilidad máxima de lluvia del día en %.
- Si la probabilidad de lluvia supera un umbral, se destaca con un texto claro (por ejemplo, "Llevá paraguas").
- Si falta algún dato del día, la tarjeta muestra lo que tiene y no muestra "undefined" ni "NaN".

## ✅ HU-03 · Pronóstico de los próximos días
Como **vecino** quiero **tocar la tarjeta del clima y ver el pronóstico de los próximos 3 días** para **organizar la semana**.
- Al tocar la tarjeta se abre `/clima`, que muestra los próximos 3 días con el nombre del día, el ícono y estado, la máxima, la mínima y la probabilidad de lluvia.
- `/clima` exige sesión: sin sesión, redirige a `/login`.
- Si el servicio falla, `/clima` muestra un mensaje claro ("No pudimos traer el pronóstico, probá más tarde") y un botón para volver al inicio.

- _A refinar:_ `TarjetaClima` hoy pide `forecast_days=1`; el pronóstico necesita más días (¿misma consulta con `forecast_days=4`, o una aparte para `/clima`?). Reusar `estadoDelCielo` y la validación con `Number.isFinite` de HU-02. → Resuelto en `stories/HU-03.md`: consulta propia de `/clima` con `forecast_days=4`.

## ✅ HU-04 · Aviso de clima fuerte en el inicio
Como **vecino** quiero **ver un cartel destacado cuando viene tormenta, granizo, viento fuerte o calor extremo** para **prepararme a tiempo (guardar el auto, entrar cosas, tomar agua)**.
- Si el pronóstico de hoy o de mañana trae tormenta o granizo, ráfagas por encima de un umbral o una máxima por encima de un umbral, el inicio muestra un cartel arriba de la tarjeta con qué viene, cuándo (hoy o mañana) y un consejo práctico.
- Sin clima fuerte en el pronóstico, no hay cartel.
- El cartel no usa el rojo de emergencias: ese color queda para SOS y pánico.

- _A refinar:_ "hoy o mañana" necesita `daily` de al menos 2 días (hoy la tarjeta pide 1) y, para tormenta/granizo/viento, `weather_code` y ráfagas del día. La consulta de `/clima` (HU-03) ya trae 4 días con `weather_code`; faltarían las ráfagas. → Resuelto en `stories/HU-04.md`.

## ✅ HU-05 · Notificación push por clima fuerte
Como **vecino** quiero **recibir una notificación en el celular cuando se espera clima fuerte** para **enterarme aunque no abra la app**.
- Un cron diario (`GET /api/cron/alerta-clima`, con `Authorization: Bearer ${CRON_SECRET}`) revisa el pronóstico con las mismas reglas de HU-04 y, si hay clima fuerte, manda una push a los vecinos suscritos con qué viene y cuándo.
- Sin el token correcto responde 401 y no manda nada.
- No repite la misma alerta para el mismo día aunque el cron corra más de una vez.
- Sin clima fuerte, responde 200 sin mandar push.

- ✅ _Pendiente de HU-04 (cubierto en HU-05: la push usa `climaFuerte`):_ usar las mismas reglas de `src/lib/clima.ts` (umbrales 60 km/h y 38 °C, un solo fenómeno, hoy antes que mañana). El granizo solo llega si el modelo lo informa: la push no puede prometerlo.
- ✅ _Pendiente de HU-04 (cubierto en HU-05: consulta sin caché y fecha del reloj de Córdoba):_ `climaFuerte` rotula "hoy" y "mañana" por posición, sin mirar la fecha. Antes de mandar una push, comparar `daily.time[0]` con la fecha de hoy en Córdoba (pasándola como parámetro, para que `src/lib/clima.ts` siga sin imports de servidor) y decidir qué pasa si falta `time`, o usar una consulta sin caché. La comparación sola no cubre una entrada vieja del mismo día ni un aviso perdido. Ver la nota de seguridad de HU-04 en `## Notas`.

## ✅ HU-06 · Una cuenta desaprobada pierde el acceso
Como **administrador** quiero **que una cuenta que desapruebo deje de entrar en el momento** para **no tener que esperar a que venza su sesión de 90 días**.
- Con la cuenta desaprobada (`verificado: false`), su próxima visita a una página del dashboard la saca a `/login`, aunque tenga un token vigente. _(Refinado en `/story`: va a `/cuenta-no-aprobada`, porque `/login` con token redirige a `/inicio`; ver `stories/HU-06.md`.)_
- Sus pedidos a las APIs que exigen sesión responden 401 y no hacen nada.
- Si se la vuelve a aprobar, puede loguearse y entrar como antes.

## ✅ HU-07 · Un cambio de rol rige en la próxima petición
Como **administrador** quiero **que un cambio de rol se aplique enseguida** para **que alguien a quien le saco permisos no los siga usando con su sesión abierta**.
- Si a un `ADMIN` se le cambia el rol a `VECINO`, su próxima visita a `/admin` ya no lo deja entrar y las APIs de gestión le responden 403.
- Si a un `VECINO` se le da un rol de gestión, lo tiene en su próxima petición, sin volver a loguearse.
- Lo que se muestra según el rol (menú, accesos) usa el rol actual.

## ✅ HU-08 · El recordatorio de parte se dispara solo
Como **guardia** quiero **recibir el recordatorio si no cargué el parte de mi turno** para **no olvidarme de cargarlo**.
- Un workflow de GitHub Actions llama a `GET /api/cron/recordatorio-parte` con `Authorization: Bearer ${CRON_SECRET}` media hora después de cada turno (08:30, 13:30, 18:30 y 23:30 de Argentina).
- Si faltan el secret `CRON_SECRET` o la variable `SITE_URL` del repo, el workflow falla con un mensaje que lo dice.
- Se puede correr a mano (`workflow_dispatch`) para probarlo.

## ✅ HU-09 · El Wrapped responde solo para años con datos
Como **vecino** quiero **compartir el resumen anual del barrio** para **mostrar lo que hace la guardia**, sin que la página pública sirva para cargar la base pidiendo cualquier año.
- `/wrapped/<año>` y `/wrapped/<año>/imagen` responden 200 para los años desde que existe Vecindar hasta el actual, y 404 para el resto (años anteriores, futuros o absurdos).
- Siguen públicas y muestran solo números agregados del barrio.

## ✅ HU-10 · El aviso compartido muestra solo un adelanto del detalle
Como **vecino** quiero **que el aviso que comparto por WhatsApp muestre solo las primeras palabras del detalle** para **que los vecinos entren a la app a leerlo entero**.
- El detalle del aviso sale cortado en las primeras N palabras, en palabra entera, seguido de "…".
- Un detalle de N palabras o menos sale completo y sin "…"; un aviso sin detalle queda como hoy.
- El resto del mensaje no cambia: tipo, 📍 lugar, autor, vencimiento y el link.

## ✅ HU-11 · El incidente compartido lleva un adelanto de la descripción
Como **vecino** quiero **que el incidente que comparto por WhatsApp diga en pocas palabras qué pasó** para **que el grupo sepa de qué se trata y entre a la app a ver el detalle**.
- El mensaje del incidente agrega el adelanto de la descripción (la misma regla de HU-10) entre la línea del autor y el link.
- Sin descripción, el mensaje queda como hoy.
- No sale nada más del incidente: ni ubicación exacta, ni fotos, ni datos de contacto.
- _A refinar:_ (barrido de HU-10) al reutilizar el corte de `plantillaAviso`, la condición tiene que mirar las palabras (`palabras.length > 0`) y no el texto, si la descripción no pasa por `trim`; repetir la amenaza de líneas falsas en el mensaje (un "Avisó…" o un link falsos) sobre esta plantilla, y revisar la descripción junto con la restricción de `visibleVecinos` (`compartir/route.ts:38`). → Resuelto en `stories/HU-11.md`: la plantilla decide por las palabras (CA-3), `visibleVecinos` sigue con 404 (CA-4) y el link falso queda como riesgo aceptado.

## ✅ HU-12 · El pedido y la mascota compartidos llevan un adelanto
Como **vecino** quiero **que el pedido y la mascota que comparto por WhatsApp muestren las primeras palabras de la descripción** para **que el grupo sepa de qué se trata y entre a la app**.
- Los mensajes del pedido y de la mascota (perdida y encontrada) agregan el adelanto de la descripción, con la regla de HU-10, entre la línea del autor y el link.
- Sin descripción, cada mensaje queda como hoy.
- No sale nada más: ni ubicación exacta, ni fotos, ni datos de contacto.
- _A refinar:_ (barrido de HU-10) al reutilizar el corte de `plantillaAviso`, la condición tiene que mirar las palabras (`palabras.length > 0`) y no el texto, si la descripción no pasa por `trim`; repetir la amenaza de líneas falsas en el mensaje sobre estas plantillas. → Resuelto en `stories/HU-12.md`: las plantillas deciden por las palabras (CA-3) y las líneas o el link falsos quedan como riesgo aceptado, como en HU-11.
- _Pendiente de HU-11:_ el corte ya es `adelanto()` en `src/lib/notificaciones-externas/plantillas.ts` (decide por las palabras); la excepción de las dos specs del puente (`openspec/changes/whatsapp-bridge/specs/notificaciones-externas/spec.md` y `docs/spec-whatsapp-bridge.md` §4) hoy cubre solo el incidente y hay que ampliarla a pedidos y mascotas. → Cubierto en HU-12: excepción ampliada en las dos specs (Definición de Hecho de `stories/HU-12.md`).

## ✅ HU-13 · La sesión se reconoce también con https
Como **vecino** quiero **que la app me reconozca la sesión en el sitio publicado** para **no volver a la pantalla de login cuando ya entré**.
- Con la cookie de sesión de https (`__Secure-authjs.session-token`) válida, una ruta protegida (`/inicio`) responde la página y no redirige a `/login`.
- Con la cookie de sesión de http (`authjs.session-token`, en local) sigue funcionando igual.
- Sin cookie, o con una cookie inválida, la ruta protegida sigue redirigiendo a `/login?callbackUrl=…`.
- _A refinar:_ (S-4 de `pendientes.md`) en `@auth/core/jwt.js:86` `getToken` busca por defecto la cookie sin prefijo (`secureCookie ?? false`), y `src/lib/auth.ts` no configura cookies. Antes de cambiar nada, comprobar qué pasa hoy en producción: si los vecinos entran sin problema, entender por qué antes de decidir el arreglo. → Resuelto en `stories/HU-13.md`: producción emite hoy `authjs.session-token` (sin prefijo) y por eso anda; el bug está latente y el proxy pasa a elegir la cookie con la misma regla que Auth.js.

## ✅ HU-14 · Después del login se vuelve solo a una página de la app
Como **vecino** quiero **que al iniciar sesión o registrarme desde un link me lleve a esa página de la app y nunca a otro sitio** para **no caer en una página falsa que me pida mis datos**.
- Con `callbackUrl` de una ruta interna (`/incidentes/12`), después del login va a esa ruta (como hoy).
- Con `callbackUrl` externo (`https://otro.sitio`, `//otro.sitio`, `javascript:…`), después del login va a `/inicio`.
- Lo mismo para el link entre login y registro (`/registro?callbackUrl=…` y `/login?callbackUrl=…`): un `callbackUrl` externo no se pasa de una pantalla a la otra.
- _A refinar:_ (S-3 de `pendientes.md`) `router.push(callbackUrl || "/inicio")` en `src/app/(auth)/login/page.tsx:37` y el `callbackUrl` de `src/app/(auth)/registro/page.tsx:62,150`. Revisar también el destino que el registro deja asociado a la cuenta pendiente de aprobación. → Resuelto en `stories/HU-14.md`: el registro no guarda destino (solo lo pasa a `/login`); se valida en el login y en los dos links, por mismo origen.

## ✅ HU-15 · Lo que ya se cerró no se comparte
Como **vecino** quiero **que un incidente, pedido o mascota ya cerrados no se puedan compartir por WhatsApp** para **que el grupo no reciba como novedad algo que ya pasó, ni una falsa alarma que nombra a alguien**.
- `POST /api/notificaciones-externas/compartir` con un incidente `RESUELTO` o `FALSA_ALARMA`, un pedido `RESUELTO` o `CERRADO` o una mascota resuelta (`estado: false`) → `409` con un mensaje claro, sin generar publicación ni mensaje.
- Con un incidente `ACTIVO`, un pedido `NUEVO` o `EN_PROGRESO` y una mascota abierta, compartir funciona como hoy.
- En el detalle de un evento cerrado, la app no muestra el botón de compartir.
- ✅ _Pendiente de HU-11 (cubierto por HU-15):_ `resolverIncidente` (`src/app/api/notificaciones-externas/compartir/route.ts:21-41`) no mira `estado`; desde HU-11 eso incluye el adelanto de la descripción.
- ✅ _Pendiente de HU-12 (cubierto por HU-15):_ `resolverRequerimiento` y `resolverMascota` (`route.ts:53-108`) tampoco miran el estado; desde HU-12 también comparten el adelanto.

## ✅ HU-16 · El vecino responde la encuesta de experiencia
Como **vecino** quiero **contestar en pocos toques cómo me va con la app** para **que los que la hacen sepan qué mejorar**.
- En el Inicio hay una tarjeta grande "¿Nos contás cómo te va con la app? Son 5 preguntas" con **Responder**; al tocarla, una pregunta por paso con botones grandes (las 5 de M-8 en `pendientes.md`; las dos de texto son opcionales).
- `POST /api/encuesta` sin sesión → `401`; con respuestas inválidas (fuera de rango, falta una obligatoria) → `400`; válida → `201` y queda guardada con el vecino y la ronda actual.
- Un segundo envío del mismo vecino en la misma ronda → `409`, y no se guarda otra respuesta.
- Al responder, la tarjeta desaparece del Inicio.

## ✅ HU-17 · La encuesta aparece solo cuando corresponde
Como **vecino** quiero **que la encuesta me la pidan cuando ya usé la app un tiempo, y poder dejarla para después** para **no sentir que me interrumpen**.
- Una cuenta con menos de 2 semanas no ve la tarjeta en el Inicio.
- **Ahora no** oculta la tarjeta; vuelve a aparecer más adelante dentro de la misma ronda (cuándo, se decide en `/story HU-17`).
- Quien ya respondió la ronda actual no ve la tarjeta; con una ronda nueva, vuelve a verla.

## ✅ HU-18 · El admin ve los resultados de la encuesta sin nombres
Como **admin** quiero **ver los resultados de cada ronda de la encuesta** para **saber cómo les va a los vecinos con la app y comparar entre rondas**.
- `/admin/encuesta` muestra, por ronda: cantidad de respuestas, promedio de facilidad (1 a 5), % de "se lee bien", NPS y los comentarios abiertos.
- Ningún resultado ni comentario muestra el nombre de quien respondió.
- Un vecino (rol sin permiso) que entra a `/admin/encuesta` no ve los resultados (redirige o `403`, como el resto de `/admin`).
- Sin respuestas en la ronda, la página lo dice en vez de mostrar números vacíos.
- ✅ _Pendiente de HU-16 (cubierto en HU-18 por I-184; el CSV queda fuera de alcance):_ mostrar `gusta`/`cambiaria` como texto de React (nunca HTML) y neutralizar `=`, `+`, `-`, `@` si se exporta a CSV (ver `## Notas` del 2026-11-24); las etiquetas de `seLee` están en `OPCIONES_SE_LEE` (`src/lib/encuesta.ts`).

## ✅ HU-19 · El botón SOS se usa con teclado y con lector de pantalla
Como **vecino** quiero **poder activar el SOS y enterarme de lo que pasa aunque no use el dedo ni vea bien** para **pedir ayuda en una emergencia sin depender de cómo uso el teléfono**.
- UX-1: el SOS (`src/app/(dashboard)/panico/BotonSOS.tsx:279-281`) es un `<button>` con un nombre accesible ("Mantener presionado 2 segundos para enviar alerta SOS") y se activa sosteniendo Espacio o Enter, igual que sosteniendo el dedo.
- UX-2: "Enviando alerta…" y "Soltá para cancelar…" se anuncian (`role="status"`) y el error se anuncia como alerta (`role="alert"`) (`BotonSOS.tsx:331-353`).
- UX-10: la instrucción "Mantené presionado 2 segundos…" se lee grande (hoy `text-sm`, 14 px) y su recordatorio no queda en `text-xs gray-500` (`BotonSOS.tsx:272, 338`).
- UX-4: el error del SOS se lee: `text-red-600` sobre `bg-red-50` da 4.36:1 (`BotonSOS.tsx:350`).

## ✅ HU-20 · El panel de una alerta se lee
Como **vecino o guardia** quiero **leer sin esfuerzo el estado de una alerta y quién escribió cada comentario** para **seguir la emergencia sin equivocarme**.
- UX-5: la firma "(equipo)" del chat de la alerta tiene contraste suficiente: `text-blue-400` sobre `bg-blue-50` da 2.42:1, en `text-xs` (`src/app/(dashboard)/panico/ComentariosAlerta.tsx:85`).
- UX-6: el texto de estado en verde del panel llega a 4.5:1: `green-600` sobre `green-50` da 3.08:1 (`panico/page.tsx:169`).
- UX-4: el error de las acciones de la alerta se lee: `red-600` sobre `red-50` da 4.36:1 (`panico/AccionesAlerta.tsx:68`).
- UX-10: los textos chicos del panel de la alerta activa suben de tamaño: la descripción del estado (`text-gray-500 text-sm`) y "Enviada a las…" (`text-xs text-gray-500`) (`panico/BotonSOS.tsx:212, 232`). _Movido desde HU-19._

## ✅ HU-21 · Reportar un incidente no se confunde con el SOS
Como **vecino** quiero **que el formulario de incidente use el color de su sección y se pueda completar con cualquier método** para **no confundirlo con una emergencia y reportar sin trabas**.
- UX-7: el formulario de `incidentes/nuevo` deja el rojo: el tipo elegido, el hover, el foco y el botón de enviar usan el naranja de la sección (`secciones.ts:43-48`), como su botón "Reportar" (`bg-orange-700`, `incidentes/page.tsx:180`). Hoy usa `bg-red-600`, `hover:border-red-300` y `ring-red-300` (`incidentes/nuevo/page.tsx:142, 143, 167, 185, 212`).
- UX-15: "Ubicación" y "Tipo de incidente" son etiquetas de verdad (`fieldset`/`legend` o `label` asociado), y cada botón de tipo dice si está elegido (`aria-pressed`) además del color, como `avisos/nuevo/page.tsx:72-90` (`incidentes/nuevo/page.tsx:107, 131, 136-147`).
- UX-8, UX-9 y UX-16: los campos tienen un borde de 3:1 o más (hoy `gray-300`, 1.47:1), un foco visible de 3:1 o más y un placeholder de 4.5:1 o más (hoy `gray-400`, 2.60:1) (`incidentes/nuevo/page.tsx:167, 185`).
- UX-4 y UX-6: el error (`:203`, `red-600` sobre `red-50`, 4.36:1) y el texto en verde (`:118`, `green-600` sobre blanco, 3.22:1) se leen; en la lista, el texto chico de `incidentes/page.tsx:215` sube de tamaño (UX-10).

## ✅ HU-22 · El inicio se lee en el móvil
Como **vecino** quiero **que el inicio tenga un título y que sus botones y textos se lean bien** para **orientarme apenas abro la app**.
- UX-14: en el móvil, el inicio tiene un `h1` (hoy "¡Hola, {nombre}!" está en `hidden sm:block`, `inicio/page.tsx:294-296`). Puede quedar oculto a la vista y visible para el lector de pantalla.
- UX-3: el botón de "Invitá a un vecino" llega a 4.5:1: blanco sobre `green-500` da 2.22:1 y su texto (18 px) no cuenta como grande (`src/components/crecimiento/InvitarVecino.tsx:137`).
- UX-9: los anillos de foco del inicio y de la tarjeta de la encuesta llegan a 3:1 (hoy `ring-blue-300`/`ring-blue-200`, entre 1.42 y 1.81:1) (`src/components/encuesta/TarjetaEncuesta.tsx:7, 12`, `InvitarVecino.tsx:137`, `inicio/page.tsx:381`).
- UX-10: los textos chicos del inicio suben de tamaño (`inicio/page.tsx:298, 453`).

## ✅ HU-23 · El menú de cuenta se toca fácil y habla claro
Como **vecino** quiero **llegar a "Mi suscripción" y "Salir" con un botón grande y ver mi rol con palabras** para **no errarle al tocar ni leer códigos**.
- UX-11: el botón del menú de cuenta en el móvil mide 48×48 px o más (hoy `w-9 h-9`, 36 px, `src/components/ui/MobileHeader.tsx:138`); los botones de los datos de pago también (hoy 40 px, `src/components/cobranza/DatosPago.tsx:61`).
- UX-17: el rol se muestra con una etiqueta legible ("Vecino", "Guardia", "Administración"…) y no como el enum (`VECINO`, `SEGURIDAD`, `ADMIN`) (`MobileHeader.tsx:155-157`).
- UX-19: "Salir" no se pinta de rojo, ni al pasar el mouse (`MobileHeader.tsx:188`, `src/components/ui/Sidebar.tsx:312`).

## ✅ HU-24 · Entrar y registrarse se completa fácil
Como **vecino nuevo** quiero **que el registro se vea como el login y que el teléfono me ayude a completarlo** para **crear mi cuenta sin trabarme**.
- UX-12: los campos del registro tienen `autoComplete` (`given-name`, `family-name`, `email`, `tel` y `new-password` en las dos contraseñas) y el email abre el teclado de email (`inputMode="email"`), como el login (`src/app/(auth)/registro/page.tsx:199, 218, 237, 258, 310, 329`).
- UX-13: el registro tiene un `h1` y sus campos y botón tienen el estilo del login (`rounded-xl`, `min-h-[44px]` o más, `text-base`, `bg-brand`), no `rounded-md sm:text-sm` (`registro/page.tsx:157-160, 205, 344`). UX-11: los botones de `registro/page.tsx:344, 395` llegan a 48 px.
- UX-8 y UX-16: en el login y el registro, el borde de los campos llega a 3:1 y el placeholder a 4.5:1 (`login/page.tsx:106, 126`, `registro/page.tsx:205…335`; el color global del placeholder está en `src/app/globals.css:126-129`, `#9ca3af`, 2.54:1).

## ✅ HU-25 · Publicar un aviso o un pedido se ve y se lee
Como **vecino** quiero **ver dónde escribir, dónde estoy parado y qué salió mal en los formularios de avisos y pedidos** para **publicar sin ayuda**.
- UX-8, UX-9 y UX-16: en `avisos/nuevo` y `requerimientos/nuevo` y en el comentario de un pedido, el borde de los campos llega a 3:1, el foco a 3:1 y el placeholder a 4.5:1 (`avisos/nuevo/page.tsx:54`, `requerimientos/nuevo/page.tsx:141, 159`, `requerimientos/[id]/ComentarioForm.tsx:55`).
- UX-4: los errores se leen: `red-600` sobre `red-50` da 4.36:1 (`avisos/nuevo/page.tsx:151`, `requerimientos/nuevo/page.tsx:175`).
- UX-11: "+ Nuevo pedido" tiene el tamaño de los demás botones principales (hoy `py-2 text-sm`, unos 36 px, `requerimientos/page.tsx:137`).
- UX-10: las etiquetas de las fotos no quedan en 11 px (`src/components/forms/ImageUpload.tsx:148, 156`).

## ✅ HU-26 · Las pantallas de mascotas se leen
Como **vecino** quiero **leer los estados y los errores de las mascotas y tocar sus botones sin errarle** para **ayudar a encontrarlas**.
- UX-8, UX-16 y UX-4: en `mascotas/nuevo`, el borde de los campos llega a 3:1, el placeholder a 4.5:1 y el error se lee (`mascotas/nuevo/page.tsx:119…165, 179`).
- UX-4 y UX-5: el error de las acciones y el texto en azul claro del detalle se leen (`mascotas/[id]/AccionesMascota.tsx:49`; `mascotas/[id]/page.tsx:144`, `blue-400` sobre `blue-50`, 2.42:1).
- UX-6 y UX-11: el texto en naranja de la lista llega a 4.5:1 (`orange-600`, 3.60:1, `mascotas/page.tsx:72`) y "+ Nueva mascota" tiene el tamaño de los demás botones principales (`mascotas/page.tsx:80`).

## ✅ HU-27 · Al cambiar de sección se ve que está cargando
Como **vecino** quiero **ver que la app está cargando cuando toco una sección** para **no volver a tocar pensando que no anduvo**.
- UX-18: las páginas del panel muestran un estado de carga mientras consultan la base (hoy no hay ningún `loading.tsx` bajo `src/app/(dashboard)/`).
- El estado de carga se anuncia ("Cargando…", `role="status"`) y no usa rojo.

## ✅ HU-28 · Los textos de estado que quedan se leen
Como **admin o vecino** quiero **leer los estados en verde, ámbar y gris de las pantallas que quedan** para **no adivinar qué dicen**.
- UX-4 y UX-6 en el admin: el error de las acciones de un usuario y de la cobranza (`red-600` sobre `red-50`, 4.36:1) y los estados en ámbar (`amber-600`, 3.20:1) llegan a 4.5:1 (`admin/usuarios/[id]/AccionesUsuario.tsx:75, 91, 103`, `admin/usuarios/page.tsx:128`, `admin/cobranza/CobranzaTabla.tsx:323`).
- UX-6 en el resto: el verde del botón de compartir (`green-600` sobre blanco, 3.22:1, `src/components/notificaciones-externas/CompartirBoton.tsx:116`) y el gris de oficios (`gray-400`, 2.60:1, `oficios/page.tsx:393`) llegan a 4.5:1.

## ✅ HU-29 · Un aviso lleva hasta 3 fotos
Como **vecino** quiero **agregar hasta 3 fotos a un aviso** para **mostrar mejor lo que está pasando**.
- En `/avisos/nuevo` se pueden subir hasta 3 fotos; con 3 cargadas, el formulario no ofrece agregar otra.
- `POST /api/avisos` guarda hasta 3 fotos → `201`; con 4 o más → `400` con un mensaje claro.
- La lista de `/avisos` muestra todas las fotos de cada aviso, y los avisos que ya existían con una foto se siguen viendo.

## ✅ HU-30 · Se puede comentar un incidente
Como **vecino** quiero **comentar un incidente que subió otro** para **aportar más datos de lo que pasó**.
- El detalle de un incidente muestra sus comentarios, del más viejo al más nuevo, con nombre y fecha, y un formulario para comentar.
- `POST /api/incidentes/[id]/comentarios` con texto → `201`; texto vacío → `400`; incidente que no existe → `404`.
- Un vecino no puede comentar ni ver los comentarios de un incidente que no es visible para vecinos → `404`, igual que el detalle.

## ✅ HU-31 · Al autor de un incidente le avisan cuando lo comentan
Como **autor de un incidente** quiero **recibir un aviso cuando alguien lo comenta** para **contestar o completar los datos**.
- Cuando otra persona comenta su incidente, al autor le llega un push con el nombre de quien comentó y el comienzo del texto, que abre el incidente.
- Si el que comenta es el propio autor, no se manda push.
- Si el push falla, el comentario se guarda igual (`201`).

## ✅ HU-32 · Cada acceso de cuenta y gestión tiene un solo ícono
Como **vecino o gestor** quiero **reconocer Mi suscripción, mi panel y Reportes por el mismo ícono en todos lados** para **no confundirlos con una sección del barrio**.
- UX-1: en `/mas`, Reportes deja de usar el ícono de Partes (`src/app/(dashboard)/mas/page.tsx:99`) y tiene uno propio, el gráfico de barras de `Sidebar.tsx:165`.
- UX-2 y UX-3: Administración, Panel de Seguridad, Cobranza y Reportes tienen un ícono cada uno, el mismo en la barra lateral (`Sidebar.tsx:78-135,181-205`), el menú de cuenta (`MobileHeader.tsx:44-59,78-82,176`) y `/mas` (`mas/page.tsx:21-25,96`), sacado de `IconoSeccion`. Ninguno usa la casa de Inicio.
- UX-3: un solo rótulo para el panel de administración en los tres lugares (hoy "Administración" y "Panel de administración").
- UX-6: en el menú de cuenta los íconos pasan de 20 px a 24 px, como en la barra lateral y `/mas`.

## ✅ HU-33 · La barra lateral separa el barrio de la cuenta y la gestión
Como **vecino o gestor** quiero **ver aparte lo que es de mi cuenta y de la gestión** para **encontrar las secciones del barrio sin mezclarlas**.
- UX-5: en la barra lateral, Mi suscripción, Panel de Seguridad, Cobranza, Reportes y Administración van en un grupo aparte, bajo un separador con un rótulo visible (como "Tu cuenta" en `/mas`). El texto exacto se decide en `/story`.
- UX-4: un acceso de ese grupo, cuando está activo, se marca en gris neutro y no con el azul de Mapa (`Sidebar.tsx:275,281`).
- El chip de esos accesos es gris (`bg-gray-100 text-gray-700`), igual que en `/mas`.
- ✅ _Pendiente de HU-32 (cubierto por HU-33, I-331 e I-332):_ "Salir" tiene un ícono de 20 px (`w-5 h-5`, `MobileHeader.tsx:14` y `Sidebar.tsx`) y los accesos de arriba de 24 px: en el menú de cuenta su texto arranca 4 px más a la izquierda. Llevarlo a `w-6 h-6` en los dos menús (o un ancho fijo para los íconos).

## ✅ HU-34 · Los resultados de la encuesta se leen de un vistazo
Como **admin** quiero **ver en cada ronda los tres resultados con la misma forma y su escala** para **entenderlos sin adivinar**.
- UX-7: las tres tarjetas (facilidad, "se lee bien" y NPS, `src/app/(dashboard)/admin/encuesta/page.tsx:72-92`) tienen la misma estructura: rótulo, número grande y desglose.
- UX-8: la facilidad dice su escala ("4,2 de 5").
- UX-13: el NPS explica debajo los cortes y la escala (promotores 9-10, pasivos 7-8, detractores 0-6; va de −100 a 100).
- UX-12: el mensaje de ronda sin respuestas (`page.tsx:54`) pasa a `text-gray-600`.

## ✅ HU-35 · La pantalla de la encuesta se recorre sin cajas vacías
Como **admin** quiero **volver al panel, saber de qué ronda se trata y no ver listas vacías** para **recorrer la pantalla sin confundirme**.
- UX-10: arriba del título hay un "← Admin" que vuelve a `/admin`, como en cobranza.
- UX-11: cada ronda se nombra en castellano ("4.º trimestre de 2026") y no con la clave interna "2026-T4".
- UX-9: si nadie escribió en "¿Qué te gusta?" o "¿Qué cambiarías?", aparece "Nadie escribió en esta pregunta" en vez de una caja vacía.
- Un comentario largo sin espacios no desborda a 320 px de ancho (`page.tsx:99,109`, WCAG 1.4.10).

## ✅ HU-36 · El clima muestra el detalle de hoy
Como **vecino** quiero **ver en `/clima` cómo está el día ahora: viento, lluvia caída y más datos** para **decidir si salgo, riego o guardo el auto**.
- `/clima` muestra arriba "Ahora" y "Hoy": temperatura y sensación térmica, viento en km/h y ráfagas, humedad, máxima y mínima, y milímetros de lluvia caídos en el día, además de lo que ya muestra. La lista final de datos de Open-Meteo se decide en `/story`.
- Si hay clima fuerte hoy o mañana (la misma regla que el aviso del inicio, `climaFuerte`), el aviso aparece arriba de `/clima`.
- Un dato que Open-Meteo no trae no se muestra (nunca "undefined" ni "NaN"); si el servicio falla, la página dice que no pudo traer el pronóstico, como hoy.

## ✅ HU-37 · Los próximos días traen lluvia en milímetros y viento
Como **vecino** quiero **ver para los próximos días cuánta lluvia y cuánto viento se espera** para **prepararme con tiempo**.
- Cada día del pronóstico muestra, además de lo que ya tiene, los milímetros de lluvia esperados y el viento máximo en km/h.
- Cuántos días se muestran (hoy son 3) se decide en `/story`.

## ✅ HU-38 · Un vecino reporta el clima con foto y lugar
Como **vecino** quiero **avisar que en mi zona cae granizo o llueve fuerte, con una foto y el punto en el mapa** para **que el barrio sepa qué está pasando y dónde**.
- En `/clima` hay un botón para reportar: tipo, detalle, foto y punto en el mapa.
- `POST /api/clima/reportes` sin sesión → `401`; sin tipo o con un punto fuera del barrio → `400`; válido → `201` con el reporte.
- `/clima` lista los reportes de las últimas 24 horas, del más nuevo al más viejo, con tipo, detalle, foto, quién y hace cuánto. Uno de hace más de 24 horas no aparece.

## ✅ HU-39 · Los reportes de clima se ven en el mapa
Como **vecino** quiero **ver en un mapa dónde están lloviendo piedras o cayendo agua** para **evitar esa zona o guardar el auto**.
- Los reportes de las últimas 24 horas aparecen en el mapa (dónde: en `/clima`, en `/mapa` o en los dos, se decide en `/story`), cada uno con el ícono de su tipo.
- Tocar un punto muestra el tipo, el detalle, la foto y hace cuánto.
- Un reporte de hace más de 24 horas no aparece en el mapa.
- ~~_Pendiente de HU-38:_ la foto del reporte en un marco de proporción fija (UX-14)~~ · resuelto en `feat/clima-compartir-fotos` (2026-12-18): hasta 3 fotos por reporte, una sola en `aspect-[16/9]` y 2 o 3 en grilla cuadrada, con `object-cover` y enlace a la foto completa. El detalle del punto en el mapa usa el mismo criterio.

## ✅ HU-40 · Al barrio le llega un push cuando reportan el clima
Como **vecino** quiero **recibir un aviso cuando alguien reporta granizo o lluvia fuerte** para **guardar el auto o cerrar las ventanas a tiempo**.
- Al guardar un reporte, a todas las cuentas aprobadas, menos a quien reportó, les llega un push con el tipo y el detalle, que abre `/clima`.
- Como mucho un push cada 30 minutos por tipo: un segundo reporte de granizo dentro de los 30 minutos del último push se guarda pero no manda push.
- Si el push falla, el reporte se guarda igual (`201`).

## ✅ HU-50 · Las notificaciones se mandan solo a servicios conocidos
Como **administrador del barrio** quiero **que la app mande las notificaciones solo a los servicios de Google, Apple, Mozilla y Microsoft** para **que nadie use el servidor para conectarse a otro lado**.
- `POST /api/push/subscribe` rechaza con `400` una dirección que no sea `https://` de un servicio de notificaciones conocido (la lista está en `stories/HU-50.md`), y la persona ve un error claro en vez de "Notificaciones activas".
- Las suscripciones ya guardadas con otra dirección no reciben envíos, pero no se borran.
- Cada envío tiene un tiempo límite: una dirección que no responde no alarga la tarea.
- _Pendiente de HU-40:_ (seguridad, fuera del barrido, anterior a HU-40) `suscripcionPushSchema` acepta cualquier texto como `endpoint` (`src/lib/validation/push.ts:4`), `src/app/api/push/subscribe/route.ts` lo guarda y `web-push` le hace un `POST` por HTTPS en cada envío, sin `timeout` (`src/lib/push/enviarPush.ts:51-61`). Una cuenta con sesión elige host y puerto. No se sabe qué alcanza la red de Vercel. **Prioritaria: va a continuación de HU-40.**

## ✅ HU-51 · Cada persona tiene un tope de dispositivos con notificaciones
Como **vecino** quiero **que nadie pueda registrar miles de dispositivos inventados** para **que un SOS me llegue sin demora**.
- Cada cuenta guarda como mucho una cantidad fija de dispositivos con notificaciones. Volver a registrar uno propio no cuenta como nuevo.
- Al llegar al tope, el dispositivo nuevo reemplaza al que hace más tiempo no abre la app en esa cuenta: un celular nuevo nunca se queda sin SOS.
- Refinada en `stories/HU-51.md`: tope de 5; las cuentas que ya lo superan se recortan al registrar un dispositivo.
- _Pendiente de HU-50:_ (seguridad, needs_validation, anterior a HU-50) `POST /api/push/subscribe` no tiene tope ni límite de pedidos, y acepta cualquier subdominio de `push.apple.com` y `notify.windows.com`. Las filas que fallan sin `410` ni `404` no se borran, y todos los envíos salen en un solo lote (`src/lib/push/enviarPush.ts`). Medido en local, sin red: preparar 10.000 envíos lleva 7 s antes de que salga el primero. Falta saber cuánto es en Vercel. Usar el patrón de topes de `CLAUDE.md` (`$transaction` + `pg_advisory_xact_lock`). **Prioritaria: va a continuación de HU-50.**
- _Pendiente de HU-50:_ (seguridad, hardening) la regla de `src/lib/validation/push.ts` no limita el largo del host. Con más de 255 caracteres `url.parse` lo deja vacío; hoy no se abre ninguna conexión porque `web-push` rechaza la audiencia VAPID vacía. Limitarlo a 253, con sus bordes, y sumar a U-129 los caracteres `\t`, `\n`, `\x7f` y `é` en la etiqueta.

## ✅ HU-52 · Una ráfaga de pedidos no demora un SOS
Como **vecino** quiero **que nadie pueda ocupar la app con miles de pedidos** para **que un SOS salga sin demora**.
- Muchos pedidos a la vez de una cuenta no hacen esperar el SOS de otra: ni al registrar dispositivos ni al reportar el clima.
- Los datos de un dispositivo (dirección y claves) tienen un largo máximo.
- Refinada en `stories/HU-52.md`: 5 pedidos a la vez por cuenta, sumando las dos rutas; los que sobran reciben `429`. El límite para el resto de las rutas: HU-53.
- _Pendiente de HU-51 (cubierto):_ (seguridad, needs_validation) `POST /api/push/subscribe` toma una conexión y espera `pg_advisory_xact_lock` con ella tomada; el pool es de 10 por proceso y no tiene plazo (`src/lib/prisma/client.ts`). `src/app/api/clima/reportes/route.ts` hace lo mismo, con un bloqueo común a todo el barrio. El plazo de 5 s de Prisma no libera la conexión: su `ROLLBACK` espera a que termine la consulta del bloqueo (leído en el código, sin ejecutar). Medido con PostgreSQL local, una consulta del SOS durante una ráfaga: con 100 registros, 174 ms (30 ms antes de HU-51); con 500, 1.008 ms (88 ms antes).
- _Pendiente de HU-51 (cubierto):_ ningún test detecta que falte el `await` del `upsert` en `src/app/api/push/subscribe/route.ts:48`: la ruta respondería `201` sin guardar. La base simulada de `route.test.ts` tiene que ejecutar cada operación de `tx` recién al esperarla, como Prisma; los tests de CA-1 y CA-2 deberían caer entonces con esa mutación.

## HU-53 · Ninguna ruta deja que una cuenta demore un SOS
Como **vecino** quiero **que un SOS salga sin demora aunque alguien sature cualquier parte de la app** para **recibir ayuda a tiempo**.
- Una ráfaga de pedidos de una cuenta a cualquier ruta de la API no hace esperar el SOS de otra.
- _A refinar:_ si el límite de HU-52 se extiende a todas las rutas (qué número no molesta a una pantalla que hace varios pedidos juntos), si los que sobran esperan su turno sin ocupar una conexión en vez de recibir `429`, o si el SOS tiene conexiones reservadas. Qué hacer con varias cuentas a la vez. Confirmar en Vercel si `DATABASE_URL` pasa por un pooler y con cuántas conexiones, y si conviene su firewall.
- _Pendiente de HU-52:_ (seguridad) cada pedido con sesión hace dos lecturas a la base antes de su propio trabajo (`src/lib/auth.ts:80` y `bloqueoPorPrueba` en `src/lib/api/guard.ts`). Medido en local, con 10 ms de ida y vuelta: 300 pedidos a una ruta con una lectura propia hacen tardar 1.339 ms a un SOS (47 ms sin ráfaga). El registro de usuarios (`src/app/api/usuarios/route.ts:143`) espera un bloqueo con la conexión tomada y solo limita por IP.
- _Pendiente de HU-52:_ ningún test cubre `AUTH_URL` (o `NEXTAUTH_URL`) definida pero vacía. Con `??` en lugar de `||` en `src/lib/tokenDeSesion.ts:16` pasa toda la suite, y con esa configuración el límite dejaría de actuar y el proxy mandaría al login a quien tiene sesión. Se cubre con un caso en la tabla de I-525 (`src/lib/api/pedidosALaVez.test.ts`): `AUTH_URL` en `""`, cookie `__Secure-` y pedido por `https`.
- _Pendiente de HU-52:_ (ux) al abrir la app, el mismo dispositivo se registra tres veces (`usePushNotifications` se monta en la barra lateral, el menú y el cartel) y ocupa por un instante 3 de los 5 lugares de la cuenta. No pierde datos, pero deja menos margen con dos dispositivos a la vez: registrar una sola vez antes de extender el límite.
- _Pendiente de HU-52:_ (seguridad, hardening) el límite de 5 protege porque el pool tiene 10 conexiones, el valor por defecto de `pg`: no está escrito en `src/lib/prisma/client.ts`, y si baja, el límite deja de alcanzar sin avisar. Además, el contador no borra la clave de una cuenta que vuelve a 0 (sin efecto práctico).

## HU-49 · Los reportes del barrio se ven aunque falle el pronóstico
Como **vecino** quiero **ver en `/clima` los reportes del barrio aunque no se pueda traer el pronóstico** para **saber dónde cae granizo cuando toco la notificación**.
- **Dado** que Open-Meteo falla, tarda más de 3 s o responde incompleto **Cuando** abro `/clima` **Entonces** veo "Reportes del barrio" con su lista, su mapa y el enlace "Reportar el clima", y el mensaje de que no se pudo traer el pronóstico.
- Con el pronóstico disponible, la pantalla no cambia.
- _Pendiente de HU-40:_ (ux, UX-2) el push de un reporte abre `/clima#reporte-<id>`, pero la página devuelve el error antes de leer los reportes (`src/app/(dashboard)/clima/page.tsx:66,69,72,78`). HU-38 lo dejó así a propósito; desde HU-40 es el destino de un aviso urgente. **Prioritaria: va después de HU-51.**

## HU-41 · La sección El Niño con la mochila de emergencia
Como **vecino** quiero **una sección El Niño con qué llevar en la mochila de emergencia y qué hacer ante una inundación** para **estar preparado**.
- Hay una sección nueva "El Niño" con su color e ícono en `src/lib/secciones.ts`, en la barra lateral, `/mas` y el inicio si corresponde; `/el-nino` sin sesión redirige al login.
- La sección muestra la mochila de emergencia como una lista que se lee fácil, y las precauciones básicas ante inundaciones. El texto se decide en `/story`.

## HU-42 · El admin publica notas en El Niño
Como **admin** quiero **publicar noticias e información de interés en El Niño** para **mantener al barrio informado**.
- `POST /api/el-nino` como admin, con título y texto (foto y link opcionales) → `201`; sin título o sin texto → `400`; sin sesión → `401`; con otro rol → `403`.
- Las notas aparecen en `/el-nino`, de la más nueva a la más vieja, debajo de la mochila de emergencia.
- El admin tiene un formulario para publicar; los demás roles no lo ven.

## HU-43 · El admin borra una nota de El Niño
Como **admin** quiero **borrar una nota vieja o equivocada** para **que en El Niño quede solo información vigente**.
- `DELETE /api/el-nino/[id]` como admin → la nota deja de verse; con otro rol → `403`; una nota que no existe → `404`.
- En `/el-nino`, el admin ve un botón para borrar cada nota, con confirmación; los demás no lo ven.

## ✅ HU-44 · La alerta del SMN para el barrio se ve en el inicio
Como **vecino** quiero **ver si el Servicio Meteorológico Nacional tiene una alerta para el barrio** para **guardar el auto y prepararme antes de que llegue la tormenta**.
- Con una alerta del SMN cuyo polígono contiene al barrio y que no venció, `/inicio` y `/clima` muestran un cartel con el nivel escrito (amarilla, naranja o roja), el evento, desde y hasta cuándo, y "Fuente: Servicio Meteorológico Nacional". Va antes del aviso de clima fuerte de Open-Meteo.
- Una alerta de otra zona, vencida o cancelada no aparece, aunque la respuesta venga de la caché. Una repetida en el feed aparece una sola vez.
- Con varias alertas para el barrio se muestra la de mayor nivel; a igual nivel, la que empieza antes.
- Si el SMN falla o tarda, las dos páginas cargan igual, sin el cartel, y esa falla no queda en caché como "sin alertas". El cartel no demora el resto del inicio.

## ✅ HU-45 · Una falla parcial del SMN no esconde la alerta por la vigencia
Como **vecino** quiero **que una falla suelta del SMN no esconda una alerta para el barrio** para **no quedarme sin aviso por un archivo caído**.
- _Pendiente de HU-44, cubierto:_ (seguridad) si falla una alerta suelta (un `500`, un corte o un redirect) y la única que alcanza al barrio no está vigente (empieza pasado mañana o ya venció), hoy se guarda como éxito y durante el tramo de 10 minutos no se ve nada ni queda `console.error`. Tiene que contar como falla: sin cartel, `console.error`, nada guardado y la visita siguiente vuelve a pedir. Test propuesto: con el reloj en 2026-12-21 13:00, una `Severe` que alcanza con `onset` 2026-12-23T09:00 y otra que responde `500`, dos visitas en el mismo tramo; otra fila con la que alcanza ya vencida. Mutación: volver a `fallas && !alcanzadas.length` (`src/components/clima/AlertaSmn.tsx`). Corrección sugerida por el barrido: `fallas && !alcanzadas.some(vigente)`.
- _Pendiente de HU-44, cubierto:_ (hardening) `references` vacío o con espacios al principio da `[""]` y una alerta sin `<identifier>` queda "reemplazada". CAP exige `identifier`; decidir si se filtra el vacío.

## ✅ HU-46 · Una cuenta suspendida o vencida no ve ninguna pantalla del dashboard
Como **administrador del barrio** quiero **que una cuenta desaprobada o con la prueba vencida deje de ver los datos en el momento** para **que nadie expulsado siga la actividad del barrio**.
- **Dado** una sesión válida de una cuenta con `verificado: false`, o con `pruebaHasta` pasada **Cuando** abre cualquier página del dashboard, también navegando desde otra ya abierta **Entonces** va a `/cuenta-no-aprobada` o a `/prueba-finalizada`, y la página no consulta sus datos.
- _Pendiente de HU-39, cubierto en el proxy y, en cada página, en HU-47:_ (seguridad) el corte está solo en `src/app/(dashboard)/layout.tsx:50` y `:57`, y Next 16.1.6 no vuelve a ejecutar el layout si el segmento coincide (`walk-tree-with-flight-router-state.js:41-45` y `:148-150`): alcanza con tener otra pantalla abierta y tocar "Mapa". `/mapa` y `/clima` entregan así los reportes (en `/clima`, con el nombre del autor), y `/mapa` también los oficios. Confirmado leyendo el código; falta observarlo con la app levantada. Pide un control común para todas las páginas, no uno por página. Es S-5 de `pendientes.md`. **Prioritaria.**

## ✅ HU-48 · Las dependencias con avisos críticos están al día
Como **administrador del barrio** quiero **que la app no use versiones con fallas de seguridad conocidas y graves** para **que nadie de afuera pueda entrar o tirarla abajo por ahí**.
- `next` a 16.5.3, `next-auth` a beta.32 y `zod` a la última 4, con `cross-spawn`, `ws` y `vite`. Sin avisos críticos en `npm audit`.
- _Pendiente de HU-46, cubierto: `.rsc` acá y `.segments` en HU-47:_ (seguridad) la 16.1.6 no pasa por el proxy las variantes `.rsc` de la raíz de cada sección. Va antes que HU-47. **Prioritaria.**

## ✅ HU-47 · Cada página revisa la cuenta antes de consultar sus datos
Como **administrador del barrio** quiero **que ninguna dirección entregue datos a una cuenta desaprobada o con la prueba vencida** para **no depender de una sola barrera**.
- **Dado** una sesión válida de una cuenta desaprobada o vencida **Cuando** una página del dashboard se ejecuta sin que el proxy la haya cortado **Entonces** la página redirige sin consultar sus datos.
- Un test falla si una página nueva no revisa la cuenta.
- _Pendiente de HU-46, cubierto: `.rsc` en HU-48; las letras codificadas, porque corta la página:_ (seguridad) con Next 16.1.6 el `matcher` de `src/proxy.ts` no cubre la variante `.rsc` de la raíz de cada sección, y el proxy no reconoce la ruta con letras codificadas. Con `next start` no llegan a la página; falta saber si Vercel las entrega.
- _Pendiente de HU-46, cubierto en HU-48:_ (seguridad) actualizar Next: la 16.1.6 está en el rango afectado por cuatro avisos de salto del proxy (GHSA-267c-6grr-h53f, GHSA-26hh-7cqf-hhc6, GHSA-6gpp-xcg3-4w24, GHSA-492v-c6pp-mqqv); el último se corrige en 16.2.11. Revisar también los avisos de diciembre de 2026 (corregidos en 16.5.2). Next recomienda controlar cerca de los datos, no en el proxy.
- _Pendiente de HU-48, cubierto:_ (seguridad) con Next 16.5.3 el `matcher` ya reconoce `/<sección>.rsc` y `/<sección>.segments/…`, pero `proxy()` deja pasar la segunda sin mirar sesión ni cuenta: recibe `/mapa.segments/_full.segment` y `esRutaProtegida` da `false` (`src/proxy.ts:46-48`). El test tiene que ejecutar `proxy()`, no solo el `matcher` (I-471). Por lectura no salen datos: Next no ejecuta la página en ese pedido y el layout corta; depende de no activar `cacheComponents` y de `src/app/(dashboard)/loading.tsx`. Falta saber cómo lo enruta Vercel.
- _A refinar:_ una función común en lugar del `auth()` de cada página. La actualización de Next va antes, en HU-48. La sesión ya lee el rol de la base en cada `auth()` (`src/lib/auth.ts`), así que revisar ahí la cuenta no sumaría consultas; hoy I-101 fija que esa consulta trae solo el rol. Son 32 páginas; las otras 5 son formularios sin datos propios, y `/reportes` lee la sesión (no la base) también en `generateMetadata`. **Prioritaria.**

## Notas
- 2026-12-24 · (HU-50) Para mirar en producción después del merge: que llegue una notificación con `POST /api/push/test`, y el cartel de inicio con el error a 320 px y con la letra agrandada.
- 2026-12-24 · (HU-50, ux) `src/components/ui/PushNotificationToggle.tsx`: al tocar "Activar notificaciones" el botón se reemplaza por un `div` mientras carga, y quien usa teclado puede perder el foco; los emojis 🔔 y 🔕 no llevan `aria-hidden`.
- 2026-12-24 · (HU-50) `src/components/ui/PushOptInBanner.tsx` no pasa `npx prettier --check` desde antes de la historia (un corte de línea).
- 2026-12-24 · (HU-50, ux) Notificaciones: el error (`text-xs`) y los botones de `PushNotificationToggle` y `PushOptInBanner` son chicos para el público mayor; el resto de la app usa `text-sm text-red-700`. Si se corta internet al activar, se lee el error del navegador en inglés (`src/lib/push/usePushNotifications.ts`). Activar desde el cartel no actualiza el botón del menú hasta recargar, porque cada uno usa su propia instancia del hook.
- 2026-12-24 · (HU-50, seguridad, hardening) `suscripcionPushSchema` no limita el largo de `endpoint`, `p256dh` ni `auth`, ni valida el formato de las claves (`src/lib/validation/push.ts`): una clave mal formada se guarda, falla en cada envío y no se borra. El largo pasa a HU-52.
- 2026-12-24 · (HU-50) `npm run lint` avisa que la directiva `eslint-disable` de `src/lib/push/usePushNotifications.ts:58` no se usa. Es anterior a la historia: se puede quitar.
- 2026-12-24 · (HU-50) `POST /api/push/test` cuenta todas las suscripciones de la cuenta, también las que no reciben envíos por tener una dirección desconocida: puede responder `ok` sin mandar nada. Lo mismo `conPush` en cobranza (`src/lib/cobranzaServer.ts`): muestra como "con notificaciones" a quien solo tiene una dirección desconocida.
- 2026-12-24 · (HU-40) Para mirar en producción después del merge: que llegue un push real de un reporte y que al tocarlo abra `/clima` en ese reporte; en un celular, cuánto del texto se ve con la notificación plegada, los emojis del título y la aclaración de `/clima/reportar` con la letra agrandada.
- 2026-12-24 · (HU-40) I-490 mira la aclaración de `/clima/reportar` sin tipo elegido; falta un caso por cada uno de los 4 tipos, que siga visible al elegirlo (mutación: `{tipo === null && …}`). Sumarlo cuando se toque ese formulario.
- 2026-12-24 · (HU-40, ux) En `/clima/reportar` los rótulos están en `text-sm`, más chicos que sus ayudas en `text-base` (`src/app/(dashboard)/clima/reportar/page.tsx`). En `/avisos/nuevo`, el 🔔 de la aclaración no lleva `aria-hidden` (línea 100).
- 2026-12-24 · (HU-40, seguridad, hardening) Push de reportes de clima: (1) un detalle con solo caracteres de formato (`\p{Cf}`, como U+200B) manda el texto en blanco, aunque el título sale bien (`src/lib/clima.ts`, `cuerpoDelPush`); al cerrarlo, cuidar el U+200D, que une emojis. (2) El límite de 140 cuenta grafemas: con marcas combinantes el texto puede pasar las 140 unidades, hasta las 300 del formulario. (3) Todos los reportes esperan el mismo lock: en una ráfaga alguno puede dar `500` por el tiempo de espera de Prisma, sin guardarse ni avisar.
- 2026-12-24 · (HU-40, seguridad) Un reporte falso ocupa los 30 minutos de su tipo: con 5 por día, una cuenta puede tapar un tipo unas 2 horas y media. Sale de decisiones ya tomadas (tope de HU-38 y límite de HU-40).
- 2026-12-24 · (HU-40, ux, idea) Anteponer "Un vecino: " al detalle del push, para que no se confunda con el del pronóstico (`src/app/api/cron/alerta-clima/route.ts`).
- 2026-12-24 · (HU-40, ux) En `/avisos/nuevo` la aclaración de la notificación está en `text-xs` (`src/app/(dashboard)/avisos/nuevo/page.tsx:99`), chica para el público mayor.
- 2026-12-24 · (HU-40) I-475 (`src/app/(dashboard)/paginas.test.ts`, HU-47) falla con la máquina cargada (dos veces seguidas con la suite, `tsc` y el lint a la vez): el caso de `/reportes` pasó los 5 s de límite de vitest, siguió corriendo de fondo y cambió los mocks de `/admin/cobranza`. Con la suite sola pasan los 1230 tests. Propuesta: un límite más alto para ese `it.each` (por ejemplo, 20 s). Hecho en HU-40.
- 2026-12-24 · (HU-40) Las rutas que mandan push con `void enviarPush…(…)` no esperan el envío: en Vercel la función puede cortarse al responder y perderlo. HU-40 usa `after()` de `next/server`; falta pasar las demás (incluido el SOS, `src/app/api/panico/route.ts:129,141`). Va junto con la nota de HU-31 sobre el `.catch` que falta.
- 2026-12-24 · (HU-40) `enviarPushBroadcast` y las otras funciones de `src/lib/push/enviarPush.ts` filtran las cuentas aprobadas (`verificado: true`), pero no miran `pruebaHasta`: a una cuenta con la prueba vencida le siguen llegando los push, aunque la app no la deje entrar.
- 2026-12-24 · (HU-47) Ningún test de `src/app/(dashboard)/layout.test.tsx` comprueba que la suscripción consultada sea la del usuario de la sesión: con `usuarioId: 1` fijo en `layout.tsx` pasan todos, y un vecino vería el aviso de deuda de otro. El código está bien; falta el test. Es anterior a HU-47.
- 2026-12-24 · (HU-47, seguridad, hardening) I-475 e I-476 recorren solo los `page.tsx` del dashboard (`src/app/(dashboard)/paginas.test.ts`): un `layout.tsx` anidado, `template.tsx`, `default.tsx` o `route.ts` nuevo que consulte la base no haría fallar la suite. Hoy no existe ninguno.
- 2026-12-24 · (HU-47, seguridad, hardening) Una sesión cuyo usuario no está en la base pasa el control (`src/lib/cuenta.ts`, y también el proxy). La app no permite borrar cuentas; si algún día se permite, hay que cortar ese caso.
- 2026-12-23 · (HU-48, seguridad) Quedan 16 avisos de `npm audit --omit=dev` (14 altos, 2 moderados), casi todos de las herramientas de Prisma. Con las de desarrollo son 32 (19 altos): los otros 5 altos son `brace-expansion`, `browserslist`, `flatted`, `js-yaml` y `picomatch`. `npm audit fix` lleva Prisma de 7.4.1 a 7.10.1: hacerlo aparte, probando las migraciones.
- 2026-12-23 · (HU-48) `eslint-config-next` 16.5.3 marca 4 errores nuevos: `login/page.tsx:16` y `registro/page.tsx:86` (`set-state-in-effect`), `MapaCliente.tsx:198` (`purity`) y `BotonSOS.tsx:68` (`immutability`). Mirar primero el de `BotonSOS`.
- 2026-12-23 · (HU-46, sin medir) `src/lib/prisma/client.ts` no comparte la instancia en producción: si el proxy se empaqueta aparte, abre su propio `Pool` además del de las páginas. Mirar las conexiones a la base después de publicar HU-46.
- 2026-12-23 · (HU-46, seguridad) `/api/lotes` (`src/app/api/lotes/route.ts:26-37`) no usa el guard: frena a una cuenta desaprobada, pero no a una con la prueba vencida, que sigue recibiendo los lotes (con quién vive en cada uno, solo si es guardia o admin).
- 2026-11-04 · (HU-05) En el plan Hobby de Vercel los crons son solo diarios: la push sale a una hora fija, así que una tormenta que se forma en el día puede no avisarse a tiempo. Hay que elegir la hora en `/story HU-05`.
- 2026-11-04 · (HU-01) Los datos de Open-Meteo tienen licencia CC BY 4.0, que pide atribución: agregar un "Datos: Open-Meteo" chico en la tarjeta o en `/clima`. Su plan gratis es para uso no comercial; Vecindar cobra suscripción. Resuelto en HU-01: atribución en la tarjeta y plan gratis por ahora, con `OPEN_METEO_URL`/`OPEN_METEO_API_KEY` listas para pasar al plan comercial. **Pendiente:** decidir cuándo contratarlo.
- 2026-11-04 · (HU-01) `npm install` informa vulnerabilidades en `npm audit`; no se revisaron. Revisadas en HU-48.
- 2026-11-04 · (HU-01) vitest quedó en 4.x porque vitest 5 pide `@types/node` ≥22 y el repo tiene 20 (Node local 22). Subir `@types/node` a ^22 destraba vitest 5.
- 2026-11-04 · (HU-01) Hardening de la tarjeta del clima (la temperatura no finita se resuelve en HU-02): `encodeURIComponent` sobre `OPEN_METEO_API_KEY` en la URL; rechazar `http://` en `OPEN_METEO_URL` (la key viajaría en claro); un test que fije que la URL (con la key) no se loguea; validar `typeof weather_code === "number"`.
- 2026-11-04 · (HU-02) I-5 (`TarjetaClima.test.tsx`) prohíbe los textos de una muestra de estados, entre ellos "Lluvia"; choca con la etiqueta "Lluvia" del bloque del día. Hoy no falla (I-5 no trae `daily`), pero un test con código desconocido y `daily` lo rompería: conviene que I-5 mire la línea del estado, no todo el HTML.
- 2026-11-04 · (HU-02) Si `daily` existe pero faltan Máx, Mín y Lluvia a la vez, la tarjeta pinta un `<p>` vacío (sin texto visible). Ningún criterio lo pide; ajustar si molesta.
- 2026-11-04 · (HU-02) Hardening de los datos del día: la lluvia no se acota a [0, 100] ni se redondea (`1e300` → "Lluvia 1e+300%" y activa el paraguas); máxima/mínima absurdas (`1e21`) salen en notación exponencial. Open-Meteo real no lo manda.
- 2026-11-05 · (HU-03) `/clima` no valida cada fecha de `daily.time`: `nombreDelDia(null)` da "Jueves 1" y `nombreDelDia("x")` da "Invalid Date". Open-Meteo real no debería mandarlo. Si se corrige, tratarlo como "sin fechas" (mensaje de error).
- 2026-11-05 · (HU-03) Riesgo aceptado, deducido y no reproducido: con `revalidate: 1800`, una respuesta guardada antes de medianoche puede servirse hasta 30 min después, y entonces `/clima` rotula hoy como "Mañana". Evitarlo pide comparar con la fecha actual en Córdoba, o sea, volver a usar el reloj del servidor.
- 2026-11-05 · (HU-03) El hardening de `OPEN_METEO_API_KEY` y `OPEN_METEO_URL` anotado en HU-01 ahora aplica en dos sitios: `TarjetaClima.tsx` y `clima/page.tsx`.
- 2026-11-05 · (seguridad, sospecha sin confirmar) `login/page.tsx:9,37` hace `router.push(callbackUrl || "/inicio")` sin exigir mismo origen, y `registro/page.tsx:62,150` lo propaga. Falta comprobar qué hace `router.push` con una URL externa o con otro esquema.
- 2026-11-05 · (seguridad) Confirmado en el código de la librería: `proxy.ts:25-30` llama a `getToken` sin `secureCookie`, así que busca `authjs.session-token`, mientras que con `https:` Auth.js emite `__Secure-authjs.session-token`, y `src/lib/auth.ts` no fija `useSecureCookies` ni `cookies`. Si producción sirve por https, el proxy mandaría a `/login` a vecinos con sesión (falla cerrado: es disponibilidad, no un bypass). Falta mirar qué cookie emite producción.
- 2026-11-05 · (seguridad, hardening) El bloqueo de prueba vencida está solo en el layout (`layout.tsx:54-55`), no en cada página. Falta comprobar si una navegación RSC reejecuta el layout. En `/clima` no importa porque son datos públicos, pero sí en páginas con datos de vecinos. · Comprobado en HU-46 (2026-12-23): no lo reejecuta. El proxy corta ahora la navegación; que lo haga cada página es HU-47. Hecho en HU-47.
- 2026-11-05 · (HU-04, seguridad, needs_validation) El cartel del inicio rotula "hoy" y "mañana" por posición y nadie compara `daily.time` con la fecha real. Con el manejador de caché por defecto de Next, una entrada vencida se sirve sin edad máxima mientras revalida en segundo plano, y solo se guardan respuestas 200: con Open-Meteo caído seguiría saliendo un "Tormenta hoy" viejo, y el tope de 30 min aceptado en HU-03 y HU-04 no se sostendría. No hace falta la caída: la primera visita después de horas sin tráfico también recibe la entrada vieja, y la caída solo lo alarga. Un test que lo reproduzca tiene que traer `current.temperature_2m` finita: sin ella la tarjeta sale por el `catch` y el verde no prueba nada. Comparar `daily.time` con la fecha real no alcanza por sí solo: una entrada de la mañana servida a la tarde del mismo día pasa la comparación, y un aviso perdido sigue perdido; para eso hace falta una consulta sin caché o con edad acotada. Que `next.config.ts` no declare `cacheHandler` no significa que se use el manejador por defecto. Falta validar en Vercel si inyecta su propio `FetchCache`, si sirve entradas vencidas mientras la revalidación falla y con qué edad máxima. Si se confirma, ocultar solo el cartel deja igual la temperatura, Máx, Mín y Lluvia viejos, y `/clima` rotula "Mañana" por posición con la misma caché.
- 2026-11-05 · (HU-04, seguridad, hardening) La consulta de la tarjeta no fija `wind_speed_unit=kmh` y no lee `daily_units`: el umbral de 60 depende del valor por defecto de la API. `clima.ts:67` acepta códigos no enteros como 95.5. La revalidación en segundo plano corre sin el timeout de 3 s, porque Next quita el `signal`. El `fetch` de la tarjeta sigue redirecciones (sin `redirect: "error"`): el proveedor podría hacer que el servidor pida otra URL, aunque de esa respuesta solo se usarían campos de clima.
- 2026-11-05 · (HU-04) Los umbrales del cartel (60 km/h y 38 °C) son fijos y no se validaron con datos del barrio. Quedó fuera de HU-04: revisarlos si el cartel sale de más o de menos.
- 2026-11-07 · (HU-05, seguridad, hardening) Cron `/api/cron/alerta-clima`: compara el token con `!==` y no en tiempo constante (igual que los otros crons); mete `OPEN_METEO_API_KEY` en la URL sin `encodeURIComponent`; `res.json()` no limita el tamaño del cuerpo (dentro de los 5 s); loguea el error completo de Prisma y de la push (podría traer datos de conexión). Los previews de Vercel comparten la DB de prod: si un preview tiene `CRON_SECRET` (y otro `OPEN_METEO_URL`), quien tenga ese secreto puede gastar el aviso del día de producción o mandar la push desde el preview (needs_validation: depende de la config de entornos en Vercel).
- 2026-11-07 · (HU-05) Quedó fuera de la push de clima: avisar una tormenta que se forma después de las 8 (Hobby: un cron diario); elegir por vecino si recibe esta push; reintentar un envío fallido o volver a avisar si el pronóstico cambia en el día; limpiar las filas viejas de `alertas_clima` (una por día con alerta).
- 2026-11-09 · (HU-06, seguridad) Un usuario borrado de la base que conserva un JWT vigente no queda afuera: el layout del dashboard y el guard de las APIs comparan `cuenta?.verificado === false`, y con la cuenta inexistente (`null`) dejan pasar; `/cuenta-no-aprobada` lo manda a `/inicio`. Pasaba igual antes de HU-06. Falta ver si las rutas fallan después al buscar al usuario, o si conviene tratar "no existe" como desaprobada.
- 2026-11-10 · (HU-06, seguridad, hardening) El layout del dashboard llama a `registrarActividad` antes de mirar `verificado` (`layout.tsx:33` vs `:50`): una cuenta desaprobada que carga una página sigue actualizando su última actividad, a diferencia de las APIs (CA-3). No afecta a otros usuarios; solo ensucia las métricas de actividad.
- 2026-11-13 · (HU-07, seguridad, hardening) El callback `jwt` de `src/lib/auth.ts` consulta el rol con `Number(token.id)` sin comprobar que sea un entero positivo; `parseId` de `src/lib/api/guard.ts:23` lo haría explícito. Hoy nadie puede aprovecharlo (el token va firmado). Además, el `catch` no distingue un corte de la base de un error de programación: los dos conservan el rol del token.
- 2026-11-16 · (HU-07) Quedó fuera de HU-07: el callback `jwt` solo refresca el rol; nombre, email y lote del token siguen con el valor del login hasta volver a loguearse. Tampoco se cachea la lectura del rol: es una consulta por cada `auth()`. Revisarlo si la carga de la base lo pide.
- 2026-11-16 · (HU-08) `GET /api/cron/recordatorio-parte` y `turnoRecienTerminado` (`src/lib/partes.ts:178`) no tienen tests propios: HU-08 solo fija las 4 horas del cron contra la ventana. Faltan los casos de la ruta (401, "ya cargado", push a `SEGURIDAD` aprobados con el `tag` por turno) y los bordes de la ventana (fin exacto, +3 hs, el turno noche después de medianoche).
- 2026-11-16 · (HU-08, seguridad, hardening) Workflow `recordatorio-parte.yml`: no exige que `SITE_URL` sea `https://` (con `http://` el Bearer viaja en claro; se puede rechazar en la misma condición del `::error::`, pero rompe una prueba local contra `http://localhost`); el JSON del endpoint (turno, `destinatarios`) queda en el log de cada corrida, visible para cualquiera si el repo es público (`-o /dev/null` lo evita, a costa del diagnóstico); quien tiene escritura en el repo puede empujar un workflow modificado a otra rama y exfiltrar `CRON_SECRET` con `workflow_dispatch` (la defensa es un `environment` protegido en GitHub); `CRON_SECRET` es uno solo para todos los `/api/cron/*` (ver S-6 y S-7 de `pendientes.md`).
- 2026-11-16 · (HU-08, seguridad, hardening) En `recordatorio-parte.yml`, `"$SITE_URL/api/cron/recordatorio-parte"` va a curl como argumento posicional: si `SITE_URL` empezara con `-`, curl lo tomaría como opción. Solo lo fija un administrador del repo; `--url "$SITE_URL/…"` lo cierra.
- 2026-11-16 · (HU-09) El Wrapped de un año ya cerrado se recalcula en cada visita (12 consultas en `construirWrapped`). Con el rango acotado es 1 año por petición válida; si el tráfico lo pide, cachearlo (por ejemplo `revalidate` en las dos rutas para los años cerrados).
- 2026-11-16 · (HU-09) `construirWrapped` (`src/lib/crecimiento/wrapped.ts`) no tiene tests contra la base: HU-09 la mockea y solo fija el rango de años. Las 12 consultas y las métricas que arma quedan sin cubrir.
- 2026-11-17 · (HU-10, seguridad, hardening) El adelanto de `plantillaAviso` (`src/lib/notificaciones-externas/plantillas.ts:76`) separa con `split(/\s+/)`, que no corta en U+0085 (NEL) ni en los caracteres de ancho cero (U+200B…U+200D, U+2060): con ellos un detalle largo cuenta como una sola palabra y sale completo, o queda un salto visual dentro del adelanto si WhatsApp dibuja el NEL. Es texto del propio autor, que antes salía entero. El detalle hecho solo de espacios ya no deja una línea vacía: desde HU-11 el aviso decide por las palabras (U-57). Desde HU-11 el corte es `adelanto()`, compartido por el aviso y el incidente: los huecos de NEL y ancho cero valen para las dos plantillas, y tampoco se neutralizan las marcas de formato de WhatsApp (`*`, `_`, `~`, ```` ``` ````) ni los controles de dirección (U+202E y similares) dentro del adelanto (cambian cómo se ve esa línea, pero no llegan a otra línea ni al link real).
- 2026-11-17 · (HU-10) `src/lib/notificaciones-externas/plantillas.ts` no cumple prettier desde antes de HU-10 (`npx prettier --check` avisa en `main`); no se reformateó para no mezclarlo con la historia.
- 2026-11-17 · (HU-10, seguridad) `POST /api/avisos` (`src/app/api/avisos/route.ts:44`) arma el cuerpo de la push con `ubicacion — detalle` sin colapsar los saltos de línea del detalle (recortado a 140 caracteres). Es otro canal que el de HU-10; revisar si la push tiene que seguir la misma regla de una sola línea.
- 2026-11-17 · (HU-11, seguridad, hardening) El adelanto del aviso y del incidente (`plantillas.ts`) deja pasar links: una descripción de pocas palabras como "Ver detalle 👉 https://otro.sitio" sale completa, justo arriba del link real del mensaje. Aceptado en HU-11 (el autor es un vecino aprobado y queda identificado en el mensaje). Si se quiere cerrar: cortar el adelanto antes de la primera palabra con `://` o `www.`, en las dos plantillas.
- 2026-11-17 · (HU-11) `src/app/api/notificaciones-externas/compartir/route.ts` no cumple prettier desde antes de HU-11 (`npx prettier --check` avisa en `main`), igual que `plantillas.ts`; no se reformateó para no mezclarlo con la historia.
- 2026-11-17 · (HU-11, seguridad) Dentro de la app, un incidente con `visibleVecinos: false` lo ven también REFERENTE_MANZANA y TESORERO: `src/app/api/incidentes/[id]/route.ts:44` y `src/app/(dashboard)/incidentes/[id]/page.tsx:49` solo bloquean al rol VECINO. Compartirlo por WhatsApp sí está bloqueado para todos los roles (I-128). Decidir qué roles ven un incidente restringido.
- 2026-11-17 · (HU-12, seguridad, hardening) El adelanto (`adelanto()` en `plantillas.ts`) puede llevar un teléfono si el autor lo escribe en las primeras 5 palabras de la descripción ("Se perdió Toby, llamar 351…"), aunque la mascota tenga su campo `contacto`, que no sale. Aceptado en HU-12. Si se quiere cerrar: cortar el adelanto antes de la primera palabra con 3 o más dígitos seguidos, en las cuatro plantillas.
- 2026-11-17 · (HU-12) `crearMascotaSchema` (`src/lib/validation/mascotas.ts`) valida `descripcion`, `zona` y `contacto` con `min(1)` antes de `trim()`: `"   "` pasa y se guarda como `""`. El pedido usa `trim().min(1)`. Fuera de alcance de HU-12.
- 2026-11-19 · (HU-12, seguridad) Dentro de la app, `GET /api/mascotas/[id]` (`src/app/api/mascotas/[id]/route.ts:27`) le devuelve a cualquier sesión el `telefono` del dueño, además del `contacto` de la mascota. No viene del diff de HU-12 (compartir no lo usa); decidir si el teléfono del dueño tiene que salir en el detalle.
- 2026-11-19 · (HU-12, seguridad, hardening) `adelanto()` (`src/lib/notificaciones-externas/plantillas.ts:36-39`) cuenta palabras pero no limita el largo: una "palabra" sin espacios, o un texto unido con espacios de ancho cero (U+200B, que `\s` no cubre), puede llevar la descripción entera al mensaje; U+0085 (NEL) llega tal cual y podría verse como salto de línea. Lo escribe el propio autor. Si se quiere cerrar: tope de caracteres en el adelanto, o normalizar U+200B/U+2060/U+0085 como espacio (junto con la nota del teléfono).
- 2026-11-20 · (HU-13, seguridad) En producción la cookie de sesión se llama `authjs.session-token`, sin prefijo: Auth.js no está usando cookies seguras, así que la emite sin el atributo `Secure`. Lo más probable es que `AUTH_URL`/`NEXTAUTH_URL` en Vercel tenga una URL `http://` (Auth.js elige por esa URL, `@auth/core/lib/utils/env.js:66-86`). Revisar las variables en Vercel y corregirlas **después** de mergear HU-13 (antes, el proxy dejaría afuera a todos los vecinos). Con HU-13, el proxy y `auth()` eligen la misma cookie: al corregirlo, las sesiones abiertas se pierden una vez (cambia el nombre de la cookie) y cada vecino vuelve a iniciar sesión, sin bucle.
- 2026-11-20 · (HU-13, hardening) El proxy decide la cookie con `(AUTH_URL ?? NEXTAUTH_URL).startsWith("https:")` (`src/proxy.ts`), mientras Auth.js usa `new URL(...).protocol`, que normaliza a minúsculas: una variable escrita `HTTPS://…` haría que el proxy busque la cookie sin prefijo y `auth()` la segura (bucle `/inicio` ↔ `/login`). Lo mismo con la cabecera `x-forwarded-proto` (`src/proxy.ts:32-33`, compara el valor entero con `"https"`): `HTTPS` o `https:` Auth.js los normaliza a cookie segura y el proxy elige la sin prefijo; con una lista `https,http`, `auth()` falla con `ERR_INVALID_URL` (revisión de código de HU-13: sobrevive la mutación `=== "https"` → `!== "http"`). Sin URL configurada, el proxy además confía en la cabecera tal como llega (barrido de HU-13; sin impacto porque la sal y el secreto siguen validando). Si se quiere cerrar: armar el protocolo con `new URL(...).protocol` igual que `createActionURL`, con tests para `HTTPS://`, `HTTPS`, `https:` y `https,http`.
- 2026-11-20 · (HU-13, seguridad) `/mi-suscripcion` y `/reportes` (`src/app/(dashboard)/`) no están en `RUTAS_PROTEGIDAS` ni en `config.matcher` de `src/proxy.ts`: solo los protege el `auth()` del layout, sin la primera barrera del proxy (viene de antes de HU-13). Las rutas fuera del dashboard (`wrapped`, `i`, `r`, `prueba-finalizada`, `cuenta-no-aprobada`) no se revisaron. Decidir si se agregan al proxy.
- 2026-11-20 · (HU-14) `src/app/(auth)/login/page.tsx` no pasa `npx prettier --check` desde antes de HU-14 (ya fallaba en `main`): formatearlo aparte, sin mezclarlo con un cambio de comportamiento.
- 2026-11-20 · (HU-14, seguridad, hardening) `destinoSeguro` (`src/lib/destino-login.ts`) acepta cualquier ruta del mismo origen después del login, incluidas `/api/…`. Hoy ninguna ruta del sitio redirige afuera con datos que controle quien arma el link (revisados `src/app/r/[codigo]/ir/route.ts`, `src/app/i/[codigo]/route.ts`, `src/proxy.ts` y el `redirect` por defecto de Auth.js), así que no hay camino. Si se agrega una ruta que redirija a un destino externo, quedaría encadenable desde `/login?callbackUrl=…`: en ese caso, limitar `destinoSeguro` a rutas de páginas o validar el destino en esa ruta.
- 2026-11-20 · (HU-15) `src/app/api/notificaciones-externas/compartir/route.ts` no pasa `npx prettier --check` desde antes de HU-15 (el `mensajeParte(...)` de `resolverParteTurno` y el `select` de `promo` en `resolverOficio`): formatearlo aparte, junto con `login/page.tsx`.
- 2026-11-24 · (HU-16, seguridad, hardening) `POST /api/encuesta` (como el resto de las rutas del repo) parsea el body con `req.json()` sin mirar el `Content-Type`. Hoy lo cubre el `SameSite=Lax` por defecto de la cookie de NextAuth; si algún día pasara a `none`, un formulario `text/plain` de otro sitio podría responder la encuesta en nombre del vecino.
- 2026-11-24 · (HU-16, seguridad, hardening) Un JWT de un usuario que ya no existe pasa `requireSession` (`bloqueoPorPrueba` con `cuenta` `null`, `src/lib/api/guard.ts:35-56`); en `POST /api/encuesta` la FK hace fallar el `create` y responde `500` sin guardar nada, pero lo correcto sería `401`. Revisar las otras rutas con `requireSession` que no tengan una FK que las proteja (ver la nota de HU-06).
- 2026-11-24 · (HU-16 → HU-18, seguridad) `gusta` y `cambiaria` de la encuesta aceptan cualquier Unicode (controles, bidi como U+202E, ancho cero). Al mostrarlos al admin en HU-18: renderizarlos como texto de React (nunca HTML ni Markdown); si se exportan a CSV o planilla, neutralizar los valores que empiezan con `=`, `+`, `-` o `@`.
- 2026-11-24 · (HU-16, seguridad, hardening) En `respuestas_encuesta`, `seLee` es `TEXT` y `facilidad`/`nps` son `INTEGER` sin `CHECK` (`prisma/migrations/20261121000245_encuesta/migration.sql:6-8`): el rango solo lo garantiza zod en `POST /api/encuesta`, la única ruta que escribe. Un enum de Prisma o un `CHECK` protegerían los promedios de HU-18 si se agrega otra forma de escribir en la tabla.
- 2026-11-24 · (HU-16, seguridad, hardening) `POST /api/encuesta`: un `gusta`/`cambiaria` con el carácter NUL (`\u0000`) pasa zod, Postgres lo rechaza y la ruta responde `500` en vez de `400`. Solo afecta el envío del propio vecino. Se cortaría con un `.refine`/`.regex` en `textoOpcional` (`src/lib/validation/encuesta.ts`).
- 2026-11-24 · (HU-16, seguridad, hardening) `POST /api/encuesta` hace `data: { usuarioId, ronda: rondaActual(), ...parsed.data }`: hoy es seguro porque `encuestaSchema` descarta las claves extra, pero si el schema algún día declarara `usuarioId` o `ronda`, el body pisaría los valores del servidor. Poner `usuarioId` y `ronda` después del spread lo deja seguro aunque cambie el schema.
- 2026-11-24 · (HU-16, hardening) En `src/lib/validation/encuesta.ts:5-7`, `.max(500)` se evalúa antes del `trim`: un `gusta`/`cambiaria` de 500 caracteres con espacios alrededor da `400`. La tarjeta lo evita con `maxLength={500}`; se corregiría con `z.string().trim().max(500)`.
- 2026-11-24 · (HU-16, seguridad, hardening) `getUserId` (`src/lib/api/guard.ts:6-8`) hace `Number(session.user.id)` sin validar: si al JWT le faltara el `id`, `NaN` llegaría a `findUnique` y la respuesta sería `500` en todas las rutas con `requireSession`. No se vio un camino para que un actor lo provoque.
- 2026-11-26 · (HU-16, seguridad, hardening) `POST /api/encuesta` (`src/app/api/encuesta/route.ts:16`) lee el body completo con `req.json()` antes de validar, sin un tope de tamaño en el código; un usuario con sesión podría mandar un body enorme. Es disponibilidad y vale para todas las rutas con el mismo patrón; si hay un límite de la plataforma (Vercel), está fuera del repo.
- 2026-11-26 · (HU-17, seguridad, hardening) `POST /api/encuesta/posponer` (`src/app/api/encuesta/posponer/route.ts:12`): con un JWT vigente de un usuario que ya no existe, `prisma.usuario.update` lanza P2025 y la ruta responde `500` sin control. Se cortaría con `updateMany` o capturando el error y devolviendo `401`/`404` (relacionado con la nota de `requireSession` y los usuarios borrados).
- 2026-11-26 · (HU-17, seguridad, hardening) `POST /api/encuesta/posponer` no limita la frecuencia: un usuario con sesión puede repetirlo sin tope, y cada llamada es una escritura (solo sobre su propia fila).
- 2026-11-26 · (HU-18) `src/app/(dashboard)/admin/page.tsx` no cumple prettier desde antes de HU-18 (la entrada "Oficios y servicios" de "Accesos rápidos" debería ir en varias líneas). No se reformateó para no mezclarlo con la historia.
- 2026-11-26 · (HU-18, seguridad, hardening) `/admin/encuesta` muestra los comentarios en orden de llegada (`findMany` sin `orderBy`) y no pide un mínimo de respuestas por ronda: con pocas respuestas, un ADMIN podría cruzar un comentario nuevo con la "Última actividad" de cada vecino (`/admin/usuarios/[id]`) y adivinar quién lo escribió. Se cerraría ordenando los comentarios alfabéticamente o mostrando una ronda recién a partir de k respuestas.
- 2026-11-30 · (HU-18, seguridad, fuera del barrido) `src/lib/auth.ts:85-89`: si la base falla al releer el rol en el callback `jwt`, se conserva el rol del token; un usuario degradado mantiene el rol viejo mientras la base no responda. Anterior a HU-18, afecta a todas las páginas con rol.
- 2026-12-01 · (relevamiento UX) "Para mirar en pantalla", sin historia hasta verlo con la app levantada: `h-bottom-nav` (`BottomNav.tsx:65`) no existe en Tailwind 4 porque sale de `tailwind.config.ts:36`, que no se carga (no hay `@config`), y `.main-mobile-padding` (`globals.css:75-77`) asume 72 px: comprobar que el final de cada página no quede tapado y cómo se ve el SOS central con `-mt-4`.
- 2026-12-01 · (relevamiento UX) "Para mirar en pantalla": el anillo `ring-red-300` del SOS en Inicio (`inicio/page.tsx:381`) y `ring-green-200` sobre el degradado de `InvitarVecino.tsx:137`; el texto `text-blue-100`/`text-blue-50` sobre el degradado de `InvitarVecino.tsx:95-157`; `text-red-50` sobre `bg-red-600` en `inicio/page.tsx:390` (4.36:1 si el fondo es plano); `whitespace-nowrap` de "Botón de pánico" a 320 px (`inicio/page.tsx:387`) y `truncate` con zoom al 200 %; `animate-pulse`/`animate-ping` del pánico con `prefers-reduced-motion`; el orden de tabulación y el foco atrapado del menú de cuenta y del `Dialog` del registro.
- 2026-12-02 · (HU-19, seguridad, fuera del barrido) `POST /api/panico` comprueba la alerta activa (`findFirst`, `src/app/api/panico/route.ts:60-82`) y después la crea (`:94`) sin transacción ni restricción única: dos POST casi juntos del mismo vecino (dos pestañas, el SOS del Inicio y el de `/panico`) pueden crear dos alertas y mandar dos push.
- 2026-12-02 · (HU-19, seguridad, fuera del barrido) `src/app/api/panico/route.ts:84` hace `await req.json()` sin `.catch`: un cuerpo inválido da 500 en vez de 400; además valida con `safeParse` y 400 a mano en vez de `respuestaValidacion`.
- 2026-12-02 · (HU-19, seguridad, hardening) el SOS de `/panico` no cancela el hold con `pointercancel` ni cuando la pestaña pasa a oculta (`visibilitychange`): con mouse en Safari (no enfoca el botón) y cambio de pestaña con el teclado, no llega `blur` ni `pointerup` y el temporizador podría disparar. Además, el callback del temporizador (`BotonSOS.tsx:111-155`) no vuelve a comprobar `sending`/`alerta` al disparar; hoy todo corte limpia el temporizador.
- 2026-12-03 · (HU-21) `vitest.config.ts` da un aviso al arrancar: se carga como CommonJS siendo ESM; se evitaría renombrándolo a `.mts`/`.mjs` o con `"type": "module"` en `package.json`.
- 2026-12-03 · (HU-21) las tarjetas de la lista de `/incidentes` siguen con metadatos en `text-xs text-gray-500` (`incidentes/page.tsx`); quedaron fuera de alcance de HU-21 (solo el conteo de la lista pasó a `text-sm text-gray-700`).
- 2026-12-03 · (HU-22) el botón "Copiar mi link" de la tarjeta de invitar (`InvitarVecino.tsx`, junto a "Invitar por WhatsApp") no tiene anillo de foco propio (`focus-visible:ring-*`): con Tab depende del contorno del navegador sobre el degradado azul.
- 2026-12-03 · (HU-23) `src/components/ui/Sidebar.tsx` no pasa `npx prettier --check` desde antes de HU-23 (línea larga del `className` de un ícono); no se reformateó para no mezclarlo con la historia.
- 2026-12-03 · (HU-24) en `src/app/globals.css:120-124` la regla `input, textarea, select { color: #171717; background-color: #ffffff }` está fuera de toda `@layer`: en Tailwind 4 le gana a cualquier utilidad `text-*`/`bg-*` puesta en un campo (por ejemplo `bg-gray-50`). HU-24 solo movió la del placeholder a `@layer base`.
- 2026-12-03 · (HU-24) en `src/app/globals.css` la regla `input:focus-visible, select:focus-visible, … { outline: 2px solid var(--brand-500); outline-offset: 2px; border-radius: 4px }` está fuera de toda `@layer`: al enfocar, el campo pierde su `rounded-*` y la regla le gana a `focus:outline-none` (pasa en el login y en el registro).
- 2026-12-03 · (HU-24) `src/app/(auth)/login/page.tsx` no pasa `npx prettier --check` desde antes de HU-24; no se reformateó para no mezclarlo con la historia.
- 2026-12-03 · (HU-24, seguridad, fuera del barrido) `src/app/(auth)/registro/page.tsx:141` muestra tal cual el `data.error` de `POST /api/usuarios`, y el servidor responde 409 "Ya existe una cuenta con ese email." (`src/app/api/usuarios/route.ts:213-216`): un visitante sin sesión puede averiguar qué emails tienen cuenta (confirmado en el barrido de 5eaf0ae; límite de 5 intentos por minuto por IP).
- 2026-12-03 · (HU-24, seguridad, fuera del barrido) la contraseña del registro pide solo 6 caracteres como mínimo (`registro/page.tsx:112`, `src/app/api/usuarios/route.ts:104`).
- 2026-12-03 · (HU-25) `src/app/(dashboard)/avisos/nuevo/page.tsx` y `src/app/(dashboard)/requerimientos/nuevo/page.tsx` no pasan `npx prettier --check` desde antes de HU-25; no se reformateó para no mezclarlo con la historia.
- 2026-12-04 · (HU-26) `src/app/(dashboard)/mascotas/nuevo/page.tsx` no pasa `npx prettier --check` desde antes de HU-26; no se reformateó para no mezclarlo con la historia.
- 2026-12-04 · (HU-26) Las etiquetas de `src/app/(dashboard)/mascotas/nuevo/page.tsx` (Nombre, Descripción, Zona, Contacto) no tienen `htmlFor` ni envuelven su campo: un lector de pantalla no asocia cada etiqueta con su campo. No lo nombra el relevamiento.
- 2026-12-04 · (HU-27) Al pasar de una lista a su detalle dentro de la misma sección (por ejemplo, `/requerimientos` → `/requerimientos/5`) no se muestra el estado de carga: el `loading.tsx` del panel solo aparece al cambiar de sección. Se resolvería con un `loading.tsx` en cada carpeta de detalle (`[id]`).
- 2026-12-05 · (HU-28) `src/app/(dashboard)/admin/usuarios/[id]/AccionesUsuario.tsx` no pasa `prettier --check` desde antes de esta historia.
- 2026-12-05 · (HU-28) `src/app/(dashboard)/admin/cobranza/CobranzaTabla.tsx` no pasa `prettier --check` desde antes de esta historia.
- 2026-12-05 · (HU-28) `src/app/(dashboard)/admin/usuarios/page.tsx` no pasa `prettier --check` desde antes de esta historia.
- 2026-12-05 · (HU-28) `src/app/(dashboard)/oficios/page.tsx` no pasa `prettier --check` desde antes de esta historia.
- 2026-12-05 · (HU-29) `src/app/(dashboard)/avisos/page.tsx` no pasa `prettier --check` desde antes de esta historia.
- 2026-12-05 · (HU-29) `src/app/(dashboard)/avisos/nuevo/page.tsx` no pasa `prettier --check` desde antes de esta historia.
- 2026-12-05 · (HU-29) `/avisos` usa `key={url}` en las fotos: si un aviso trae dos veces la misma URL, la clave se repite. El schema no impide duplicados.
- 2026-12-05 · (HU-29) `POST /api/uploads` decide el tipo del archivo con `file.type`, que declara el cliente, sin mirar los bytes.
- 2026-12-05 · (HU-29, seguridad, hardening) `next.config.ts` deja que `next/image` optimice imágenes de cualquier `*.supabase.co` y `*.supabase.in`, más amplio que el origen exacto que exige `POST /api/avisos`. Afecta a todas las secciones. Si se quiere cerrar: limitar `remotePatterns` al host de `NEXT_PUBLIC_SUPABASE_URL` y la ruta del bucket.
- 2026-12-05 · (HU-29, hardening) En `/avisos`, `CompartirEnGrupo` baja al montar hasta 3 fotos de 5 MB por aviso en cada navegador con Web Share, aunque el vecino no toque Compartir: datos móviles del público mayor. Si se quiere cerrar: bajar las fotos al tocar Compartir, o solo las de avisos visibles.
- 2026-12-05 · (HU-29, hardening) En `POST /api/avisos` (`src/app/api/avisos/route.ts:21-37`) el tope `MAX_AVISOS_POR_DIA` es un `count` seguido de un `create`, sin transacción: con pedidos simultáneos un vecino puede pasarse del tope. Viene de antes de HU-29. Si se quiere cerrar: contar y crear dentro de una transacción serializable, o un índice/contador por autor y día.
- 2026-12-05 · (HU-29) `POST /api/requerimientos` acepta cualquier cantidad de fotos y cualquier texto como foto (`z.array(z.string())`), sin el filtro de origen que HU-29 puso en avisos. Quedó fuera de alcance de HU-29.
- 2026-12-08 · (HU-30) `src/lib/validation/incidentes.ts` no pasa `prettier --check` desde antes de esta historia (la línea `export type ActualizarIncidenteInput`).
- 2026-12-08 · (HU-30, seguridad) `GET /api/incidentes/[id]` responde `403` a un vecino con un incidente oculto, mientras `POST /api/incidentes/[id]/comentarios` (HU-30) y la página de detalle responden `404`. El `403` confirma que el incidente existe. Si se quiere cerrar: responder `404` también en el GET.
- 2026-12-08 · (HU-30, hardening) El corte de incidentes ocultos (`visibleVecinos: false`) excluye solo a `VECINO` en la página, el GET y el POST de comentarios: un rol nuevo en el enum los vería sin que nadie lo decida. Si se quiere cerrar: una lista de roles permitidos en `src/lib/permisos.ts`, compartida (junto con la nota del 2026-11-17 sobre referente y tesorero).
- 2026-12-08 · (HU-30, UX) En los comentarios de admin de pedidos (`src/app/(dashboard)/requerimientos/[id]/page.tsx:239`), la fecha `text-gray-500` sobre `bg-blue-50` da 4.44:1 y no pasa WCAG AA; en incidentes se corrigió a `text-gray-600` en HU-30.
- 2026-12-08 · (HU-30, UX) El detalle de incidente y el de pedidos usan textos de 14 y 12 px (`text-sm`, `text-xs`) y botones de unos 36 px de alto, por debajo de lo que pide el público mayor (16 px y 48 px). Decidirlo para las dos pantallas juntas.
- 2026-12-08 · (HU-30) Las claves de `comentarios_incidentes` y `comentarios_requerimientos` hacia `usuarios` son `ON DELETE RESTRICT`: borrar un usuario que comentó falla. Decidir si se borran sus comentarios o se anonimizan.
- 2026-12-08 · (HU-30, UX) Comentarios de pedidos e incidentes (revisión de UX de HU-30): la tarjeta `bg-gray-50 border-gray-100` no se distingue del fondo `bg-gray-50` de la página (borde 1.05:1), propuesta `bg-white border-gray-200` como las demás tarjetas; el campo no tiene etiqueta visible (solo `aria-label` y placeholder), propuesta "Tu comentario"; el campo corta en 1000 caracteres sin avisar, propuesta un contador desde 900. Decidir para las dos pantallas, junto con la nota de los tamaños de 14 y 12 px.
- 2026-12-08 · (HU-30) La fecha de los comentarios de pedidos e incidentes usa `toLocaleDateString("es-AR", …)` sin `timeZone`: en un servidor en UTC (Vercel), un comentario escrito después de las 21:00 de Argentina muestra el día siguiente. Si se quiere cerrar: `timeZone: "America/Argentina/Cordoba"`, con un test a las 23:30 de Argentina.
- 2026-12-08 · (HU-30, UX) En el detalle de incidente, los títulos de bloque usan dos estilos: "Imágenes adjuntas" (`text-xs font-semibold text-gray-500 uppercase tracking-wide`, `page.tsx:206`) y "Comentarios (n)" (`text-sm font-semibold text-gray-700`). Propuesta: unificar en el segundo, más legible para el público mayor.
- 2026-12-08 · (HU-30, seguridad) El detalle de incidente (`src/app/(dashboard)/incidentes/[id]/page.tsx`) trae los comentarios en el mismo `findUnique` antes del corte por visibilidad para vecinos. Hoy `notFound()` corta antes de mostrar nada; cargar los comentarios después del corte evitaría que un cambio futuro del render los deje pasar.
- 2026-12-08 · (HU-30, UX) El aviso de error de los formularios de comentar (incidentes y pedidos, `ComentarioForm.tsx`) es texto suelto (`text-sm text-red-700 mt-1`); en "Reportar incidente" va en caja (`text-sm text-red-700 bg-red-50 rounded-lg px-4 py-2.5`). Unificar los dos formularios de comentar.
- 2026-12-08 · (HU-30, seguridad) `parseId` (`src/lib/api/guard.ts:25`) usa `Number.parseInt`, que acepta prefijos: `/api/incidentes/7abc/comentarios` comenta el incidente 7. Endurecer a solo dígitos (`/^\d+$/`), con un test de tabla de bordes, para todas las rutas que lo usan.
- 2026-12-08 · (HU-31) Los pushes de comentarios de pedidos, pánico e incidentes cortan el texto con `slice(0, 120)` sobre `.length` (UTF-16): un emoji justo en el borde queda partido y se ve como un carácter roto en el celular (`"a".repeat(119)+"😀"` → `"\ud83d"` al final). Si se quiere cerrar: cortar por code points (`Array.from`) en los tres, con un caso de emoji en el borde.
- 2026-12-08 · (HU-31) Otras rutas mandan el push con `void enviarPush…(…)` sin `.catch` (por ejemplo `src/app/api/requerimientos/[id]/comentarios/route.ts:60`): si falla la búsqueda de suscripciones, el rechazo queda sin manejar. Sus tests con `mockRejectedValue` no lo detectan, porque el mock de vitest engancha un manejador a la promesa que devuelve y oculta el rechazo (ver I-323 de HU-31 para un test que sí lo detecta).
- 2026-12-08 · (tanda 6, UX) Fuera del relevamiento: los accesos del panel `/admin` (`src/app/(dashboard)/admin/page.tsx:225-238`) usan emojis (📝, 💰, 🧰…), un tercer lenguaje de íconos, y ahí "Mapa del barrio" y "Pedidos" aparecen sin su color de sección. `Sidebar.tsx:30-61` y `MobileHeader.tsx:27` duplican íconos que ya están en `IconoSeccion` (sale con HU-32).
- 2026-12-08 · (HU-33, UX) En el pie de la barra lateral, el texto "Salir" es `text-sm` (14 px, `Sidebar.tsx:244`) con `py-1`: por debajo de los 16 px y 48 px del resto, para un público mayor.
- 2026-12-08 · (HU-33, UX) El chip del rol (`bg-blue-50 text-blue-700`, `Sidebar.tsx:239`) y el avatar (`Sidebar.tsx:226-227`) siguen en azul; desde HU-33 el azul queda solo para Mapa y pueden leerse como algo de esa sección.
- 2026-12-08 · (HU-33, UX) El enlace SOS de la barra lateral no tiene `focus-visible:ring-*` propio (`Sidebar.tsx:156`), a diferencia del resto (`:174`): posible WCAG 2.4.7 si el foco del navegador no se ve sobre `bg-red-50`.
- 2026-12-08 · (HU-33, UX) Los bordes de las secciones activas (`border-*-300` en `src/lib/secciones.ts`, por ejemplo blue-300 1.81:1 sobre blanco) no llegan a 3:1 (WCAG 1.4.11), y desde HU-33 pesan menos que el activo gris (`border-gray-500`, 4.84:1). Subirlos a `-400`/`-500` para que todos los activos pesen igual.
- 2026-12-09 · (HU-35, UX) El enlace "← Admin" de `/admin/cobranza` (`page.tsx:202-207`) es `text-sm text-gray-500` (14 px, 4.6:1); en `/admin/encuesta` se hizo `text-base text-gray-600` (16 px, 7.56:1). Unificar los enlaces de vuelta del admin: cobranza, oficios (`admin/oficios/page.tsx:65-67`) y usuarios (`admin/usuarios/page.tsx:117-124`) siguen en `text-sm text-gray-500`, y el de encuesta no tiene hover (UX-1 de la revisión de código de HU-35: `hover:text-gray-900 hover:underline`; I-343 mide la clase exacta, hay que ajustarlo).
- 2026-12-10 · (HU-36, UX) Retoque de estilos de `/clima`: los valores de "Hoy" (`page.tsx:179`, `<dd>`) no llevan `tabular-nums`, y son las únicas cifras del clima sin él (revisión de UX de `314e681`); la atribución "Datos: Open-Meteo" sigue en `text-xs` (12 px) en `/clima` y en la tarjeta del inicio. Ideas que quedaron sin decidir: el brillo decorativo en la tarjeta "Ahora" y si los `h2` de "Ahora", "Hoy" y "Próximos días" van todos dentro o fuera de sus tarjetas.
- 2026-12-10 · (HU-37, UX) Idea para `/clima`: pegar la unidad al número (espacio duro o cada parte en `whitespace-nowrap`) en `Viento 14 km/h · Ráfagas 27 km/h` y `19,8 mm`, para que la línea solo se corte en el ` · `; y revisar si el ` · ` se lee bien en lectores de pantalla, en toda la tarjeta.
- 2026-12-11 · (HU-38, seguridad) `POST /api/avisos` tiene la misma carrera que tenía el tope de reportes de clima: `count` y `create` sin transacción (`src/app/api/avisos/route.ts:21-37`), así que pedidos simultáneos saltan el tope de 3 avisos por día. Arreglo: `$transaction` con `pg_advisory_xact_lock` de dos claves, como el de HU-38 (I-384). También: `src/lib/api/rateLimit.ts` es en memoria y no sirve como control duro en serverless.
- 2026-12-11 · (HU-38, UX) `ImageUpload` ya agrega "(opcional)" al rótulo, así que `label="Foto (opcional)"` se lee "Foto (opcional) (opcional)": pasa en `src/app/(dashboard)/avisos/nuevo/page.tsx:129` ("Fotos") y en `PromoDueno.tsx:170`. Corregido solo en `/clima/reportar` (I-387).
- 2026-12-11 · (HU-38, seguridad) Hardening del barrido de `POST /api/clima/reportes` (sin hallazgo): (1) `fotoDeLaSubida` no comprueba que la foto la haya subido el mismo autor (también en avisos; las fotos ya son públicas en el bucket); (2) un usuario borrado con JWT vigente pasa `requireSession` (`guard.ts:43`, `cuenta === null`) y el `create` falla por la FK con un 500 sin manejar; (3) la transacción con el advisory lock usa el timeout por defecto de Prisma: con muchos POST simultáneos del mismo autor, los que esperan pueden dar 500 en vez de 429 (falla cerrado).
- 2026-12-11 · (HU-38, UX) Jerarquía de los rótulos de formulario: los `legend`/rótulos van en `text-sm` (14 px) en `/clima/reportar`, `avisos/nuevo` e `ImageUpload`, pero en `/clima/reportar` la instrucción y el estado del mapa pasaron a `text-base` (UX-12), así que "¿Dónde?" queda más chico que su contenido. Decidir para todo el sistema si los rótulos pasan a `text-base` (UX-15). También: el borde `border-gray-200` de los botones de tipo no elegidos mide 1.24:1 sobre blanco (patrón compartido con `avisos/nuevo`).
- 2026-12-18 · (fuera de tanda, pedido del navigator) Los reportes de clima se comparten por WhatsApp como avisos y partes (`tipoEvento: "CLIMA"`, link reutilizable a `/clima#reporte-<id>`, solo mientras el reporte tiene menos de 24 h) y aceptan hasta 3 fotos (`reportes_clima.foto` pasó a `imagenes text[]`, la migración copia la foto existente). Más ajustes de estilo en `/clima` y `/clima/reportar`.
- 2026-12-22 · (HU-44, seguridad) Hardening del barrido de `AlertaSmn` (sin hallazgo): `respuesta.text()` y `alerta.text()` no tienen tope de largo y la cantidad de `<link>` del índice tampoco (`src/components/clima/AlertaSmn.tsx`); solo lo acota el plazo de 8 s y solo importa si alguien altera el feed del SMN.
- 2026-12-22 · (HU-44) Deuda vista de pasada en `AlertaSmn`: el `console.error` dice "no se pudo bajar el índice" pero también cubre fallas de alertas y el plazo; `decodificar` no decodifica `&quot;` ni `&apos;`; en `AlertaSmn.test.tsx`, I-402 espera con `while (!listo)` y `.then` (giraría si el componente lanza; `.finally` lo evita), la tabla de I-408 tiene un campo `previo` sin uso y la tabla de fallas que rechazan está duplicada entre I-418 e I-420.
- 2026-12-23 · (HU-45, seguridad) Candidato a historia: una alerta suelta del SMN que responde `200` con algo que no es CAP (por ejemplo, un HTML de mantenimiento) no cuenta como falla (`src/components/clima/AlertaSmn.tsx:153-157`): se lee como alerta vacía y, si no hay otra vigente, se guarda como "sin alertas" sin registro. El índice sí se valida (`:140`). Una avería real del SMN podría esconder una alerta.
- 2026-12-23 · (HU-39) El mapa de la lista de incidentes (`src/app/(dashboard)/incidentes/IncidentesMapaView.tsx:61`) no aísla los `z-index` de Leaflet (400 a 1000): al hacer scroll en el celular taparía el encabezado (`z-40`) y la barra de abajo (`z-50`). Deducido del código, sin comprobar en el navegador; se arregla con `isolate` en el contenedor. Falta mirar también los mapas del detalle y de nuevo incidente.
- 2026-12-23 · (HU-39) La regla de 24 horas de los reportes de clima sigue escrita aparte en `src/app/api/notificaciones-externas/compartir/route.ts:236` (`resolverClima`): podría usar `filtroReportesVigentes` de `src/lib/clima.ts`. Además, `clima.ts` importa el tipo `PinClima` desde `src/components/clima/MapaReportes.tsx`; lo natural es que el tipo viva en `lib`.
- 2026-12-23 · (HU-39, seguridad, sospecha sin confirmar) `/api/uploads` guarda las fotos tal como llegan (`src/app/api/uploads/route.ts:64-76`) y no hay código que quite los metadatos: una foto con GPS publicaría dónde se sacó, aunque el punto del reporte se marque a mano. Afecta a toda foto que se sube por ahí. Falta comprobar si el celular o Supabase los quitan.
- 2026-12-23 · (HU-39, seguridad) La duda sobre el corte de cuentas desaprobadas o con la prueba vencida, que está solo en el layout (nota de 2026-11-05), alcanza ahora también a los reportes de clima que entrega `/mapa` (`src/app/(dashboard)/mapa/page.tsx:27` solo mira que haya sesión).
- 2026-12-23 · (HU-39, ux) El mapa de la lista de incidentes (`IncidentesMapaView.tsx:62`) también mide 220 px y sus globos no dejan margen para los botones de zoom: podrían cortarse o quedar tapados, como pasaba en `/clima`. Sin comprobar en pantalla.
- 2026-12-23 · (HU-39, ux) Los botones de zoom y de cerrar agrandados en `src/app/globals.css` (44 y 32 px) tienen la misma especificidad que los de `leaflet.css`: si esa hoja carga después, en todos los mapas ganan los chicos (30 px en pantallas táctiles). Medido en Chrome fuera de la app con los dos órdenes; falta ver cuál usa la app. En HU-39 se corrigió solo el margen del globo, subiendo la especificidad.
- 2026-12-23 · (HU-39, ux) El emoji del título del globo de clima (`src/components/map/ReportesClimaLayer.tsx:49`) no lleva `aria-hidden`: un lector de pantalla puede leer su nombre antes de "Granizo". Aceptado en HU-39; se arregla envolviéndolo en `<span aria-hidden="true">`.
- 2026-12-23 · (HU-39, ux) Leaflet anuncia en inglés "Zoom in", "Zoom out" y "Close popup" en todos los mapas: conviene pasarlos a español en todos juntos.
- 2026-12-23 · (HU-39, seguridad, hardening) No hay `Content-Security-Policy` en `next.config.ts`, `vercel.json` ni `src`: en los globos armados como HTML, `escapeHtml` es la única barrera.
- 2026-12-23 · (HU-39, seguridad, hardening) `/api/uploads` confía en el `file.type` que declara el navegador y no mira los bytes (`src/app/api/uploads/route.ts:48` y `:62`).
- 2026-12-23 · (HU-39) Vitest avisa que `vitest.config.ts` usa sintaxis ESM cargada como CommonJS y que `configLoader: 'native'` va a ser el valor por defecto en una versión mayor de Vite. Hoy no falla; se resuelve con la extensión `.mts` o `"type": "module"`.
- 2026-12-23 · (HU-39) `src/app/(dashboard)/mapa/page.tsx`, `MapaCliente.tsx` y `src/components/map/MapView.tsx` no cumplen prettier desde antes de HU-39 (`npx prettier --check` avisa); no se reformatearon para no mezclarlo con la historia.
- 2026-12-25 · (HU-52) En `DELETE /api/push/subscribe`, ningún test nota si falta el `await` del `deleteMany` (comprobado con mutación): con Prisma, sin él la baja no se ejecuta. Se arregla con la base simulada que corre al esperarla (`alEsperarla` en `src/app/api/push/subscribe/route.test.ts`).
