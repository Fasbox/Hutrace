# Estado de desarrollo

Última actualización: 2026-12-05 (America/Bogota).

## Fase 0 implementada en código

- Vite/React/TypeScript estricto, Tailwind y base shadcn/Radix.
- Google OAuth PKCE, recuperación/cierre de sesión y rutas protegidas.
- Propietario único, RLS, Storage privado e integridad relacional.
- Layout desktop/móvil, temas, tokens, navegación y Ctrl/Cmd+K.
- Vitest/RTL, pgTAP, Playwright, ESLint/Oxlint y CI.
- Cloudflare Pages elegido. La compilación incluye `_headers` y `robots.txt`. La guía de configuración está en `docs/DEPLOYMENT.md`.

## Verificación real

- `npm run lint`: correcto, sin advertencias (ESLint + Oxlint).
- `npm run typecheck`: correcto.
- `npm run test`: 2 archivos, 2 pruebas unitarias correctas.
- `npm run test:e2e`: 6 pruebas correctas en Chromium de escritorio y móvil, incluida la apertura directa de `/inicio` sin sesión.
- `npm run build`: correcto; queda una advertencia de chunk principal de 712 kB (208 kB gzip) a optimizar al crecer las rutas.
- `npm audit`: 0 vulnerabilidades durante la instalación.
- `db:start` y `db:types` requieren un runtime de contenedores. El CLI no encuentra Docker ni Podman. `db:test` intentó conectarse a `127.0.0.1:54322` y no pudo iniciar las pruebas.
- El primer push a GitHub (`21643cf`) pasó los trabajos `web` y `database`. CI aplicó la migración en un Supabase temporal, pasó pgTAP y publicó el artefacto `database-types`.
- En `https://hutrace.pages.dev/login`, el botón de Google inicia OAuth con PKCE y abre la pantalla de acceso de Google. Pages sirve `/auth/callback` con HTTP 200.
- El cliente usa `src/types/database.generated.ts` generado por GitHub Actions a partir de las migraciones.
- La migración `20261205000100` quedó aplicada y registrada en Supabase alojado. Se confirmó RLS en `public.projects` y `storage.objects`, y el bucket `private-files` está marcado como privado con un límite de 20 MiB por archivo.
- La identidad de Google confirmada del propietario quedó aprovisionada. Supabase creó su perfil y preferencias. Se verificó que Google sigue habilitado y que los nuevos registros están desactivados.

## Bloqueos

- Falta verificar desde el navegador del propietario que su cuenta entra al workspace y conserva el acceso al recargar.
- Fases 1–4 no iniciadas; sus rutas declaran el estado y no ofrecen acciones falsas.
