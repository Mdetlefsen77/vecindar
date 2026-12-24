## Proyecto
- **Stack:** TypeScript 5 (strict) · Next.js 16.5.3 (App Router) + React 19.2.3 · Prisma 7.4.1 + PostgreSQL · NextAuth 5 beta · zod 4 · npm (`package-lock.json`)
- **Instalar:** `npm install`
- **Tests:** `npm test` (vitest 4, `vitest run`, una sola corrida; no carga `.env`) · **un test:** `npx vitest run <archivo>` · **por nombre:** `npx vitest run -t "<nombre>"`
- **Typecheck:** `npx tsc --noEmit --incremental false` · **Lint:** `npm run lint` · **Build:** `npm run build` (ver Efectos)
- **Levantar:** `docker start vecindar-postgres` y `npm run dev` (puerto 3000; `DATABASE_URL` del `.env` apunta al Postgres local)
- **Tests en:** junto al código, `src/**/*.test.{ts,tsx}` · config `vitest.config.ts` (alias `@` → `src`, entorno node) · helpers: ninguno aún
- **Git:** principal `main` · ramas `feat/`, `fix/`, `chore/` · remoto `origin` (github.com/Mdetlefsen77/vecindar) · host github · integración `pr → main` · commits conventional commits con scope opcional (`feat(mapa): …`) · tags semver del producto (`v0.1.0`, uno por merge de historia)
- **Efectos:** ⚠ `npm run build` corre `prisma generate` (reescribe `src/generated/`, versionado) y `scripts/migrar.mjs` → `prisma migrate deploy` contra `DIRECT_URL ?? DATABASE_URL` si no hay `VERCEL_ENV` o es `production` (en local migra la DB del `.env`, que es `localhost:5432/vecindar` en el contenedor Docker `vecindar-postgres`; los previews de Vercel comparten la DB de prod pero no migran) · ⚠ `npx tsx src/scripts/seed-*.ts` escribe en la DB; `seed-lotes.ts --reset` borra manzanas, lotes y requerimientos · ⚠ `npm run format` reescribe todo el repo · ⚠ `/api/cron/*` escriben en la DB y mandan push
- **Lint solo avisa:** `no-unused-vars`, `no-unused-expressions`, `jsx-a11y/*`, `import/*` son `warn`
- **Estructura:** `src/app/(dashboard)/` páginas autenticadas · `src/app/(auth)/` login/registro · `src/app/api/<recurso>/route.ts` · `src/components/<módulo>/` · `src/lib/` dominio y helpers (`cuenta.ts`, `api/guard.ts`, `api/validation.ts`, `validation/` zod, `permisos.ts`, `secciones.ts`, `push/`, `prisma/client.ts`) · `src/generated/` cliente Prisma · `src/scripts/` seeds · `src/proxy.ts` guard de sesión · `prisma/` schema y migraciones · `docs/` specs y `dev-rules.md` · `openspec/`
- **Arquitectura:** `route.ts` / `page.tsx` → `@/lib/prisma/client` directo → PostgreSQL (sin services ni repositories). `src/components/` no importa prisma. Los componentes cliente usan `fetch("/api/…")`. Las reglas de roles están en `src/lib/permisos.ts` (ver `docs/dev-rules.md`).
- **Receta · endpoint (ejemplo: `POST /api/avisos`):**
  1. `prisma/schema.prisma` + `npx prisma migrate dev --name <nombre>` y después `npx prisma generate` (con Prisma 7.4.1 `migrate dev` no regenera el cliente en `src/generated/`; comprobado en HU-05)
  2. schema zod en `src/lib/validation/<módulo>.ts`
  3. constantes y labels en `src/lib/<módulo>.ts`, sin imports de servidor
  4. `src/app/api/<recurso>/route.ts`: `requireSession()` → `schema.safeParse(await req.json().catch(() => ({})))` → `respuestaValidacion(parsed.error)` → `prisma.*` → `NextResponse.json(…, { status: 201 })`
  5. si es una página nueva: `src/proxy.ts` (`RUTAS_PROTEGIDAS` + `matcher`) y `src/lib/secciones.ts`
  6. si hay roles: `src/lib/permisos.ts`
- **Receta · pantalla (ejemplo: `/avisos`):** `src/app/(dashboard)/<sección>/page.tsx` Server Component con `await exigirCuenta()` (`src/lib/cuenta.ts`: corta sin sesión, con la cuenta desaprobada o la prueba vencida, y devuelve la sesión; `src/app/(dashboard)/paginas.test.ts` falla si una página no lo hace) → rol → `prisma` · interactividad en `src/components/<sección>/*.tsx` o `"use client"` + `fetch` · entrada en `proxy.ts` y `secciones.ts`
- **Receta · cron (ejemplo: `limpiar-avisos`):** `src/app/api/cron/<nombre>/route.ts` `GET` con `Authorization: Bearer ${CRON_SECRET}` + entrada en `vercel.json` `crons` (Hobby: solo diarios)
- **Patrones:**
  - validación: zod + `respuestaValidacion` (`src/lib/api/validation.ts`) (también hay `safeParse` con 400 a mano en otras routes, no se sigue)
  - errores: `NextResponse.json({ error }, { status })` inline; guards `requireSession`/`requireRole` devuelven `{ response }` (también hay `HttpError` en `usuarios/route.ts` para cortar transacciones)
  - config: `process.env.*` directo, sin `.env.example`
  - logs: `console.error`/`console.warn`, sin logger
  - tests de páginas y layouts: el mock de `redirect` lanza como el de Next (`vi.fn(() => { throw new Error("NEXT_REDIRECT") })`), si no el código sigue de largo y el test no protege el corte (HU-06); el mock de `prisma` suma `usuario.findUnique` con una cuenta aprobada (`{ verificado: true, pruebaHasta: null }`), que es lo que lee `exigirCuenta()` (HU-47)
  - tests del proxy: `src/proxy.test.ts` mockea `next-auth/jwt` para todo el archivo; lo que dependa de la cookie de sesión real (nombre, sal, `secureCookie`) va en `src/proxy.sesion.test.ts`, con el `getToken` real y un token de `encode` (HU-13)
  - tests de páginas cliente: `// @vitest-environment jsdom` en el archivo, `@testing-library/react` con `fireEvent` (sin `user-event`), `next/navigation` y `next-auth/react` mockeados con `vi.mock`, y `fetch` con `vi.stubGlobal` si la página lo llama al montar. Ejemplos: `src/app/(auth)/login/page.test.tsx` y `registro/page.test.tsx` (HU-14)
  - topes por usuario ("5 por día"): `count` + `create` dentro de `prisma.$transaction(async (tx) => …)` que empieza con `` tx.$executeRaw`SELECT pg_advisory_xact_lock(${ESPACIO}, ${usuarioId})` `` (dos claves, un espacio propio por módulo: clima usa 38, y 40 para el push de reportes; los dispositivos con notificaciones, 51) y corta con el `429` dentro de la transacción. En los tests se mockea `$transaction`, y la carrera se prueba con `Promise.all` y un mutex por clave en `$executeRaw`. Ejemplo: `src/app/api/clima/reportes/route.ts` e I-384/I-390 (HU-38). `avisos` todavía no lo hace (`## Notas` de `backlog.md`)
  - UI: público mayor, con botones y textos grandes, un color por sección (`src/lib/secciones.ts`) y rojo solo para emergencias
