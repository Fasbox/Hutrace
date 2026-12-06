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

## Bloqueos

- El trabajo de base de datos de GitHub Actions aún espera el primer push. Comprueba las migraciones y pgTAP en un Supabase temporal, y ofrece los tipos generados como artefacto. Docker en el PC es opcional para este flujo.
- Falta publicar la interfaz de validación en Cloudflare Pages y comprobar el acceso OAuth real con la cuenta propietaria.
- Falta incorporar los tipos del artefacto `database-types` cuando termine en verde el trabajo de base de datos.
- Migración y pgTAP requieren una ejecución real en PostgreSQL antes de declarar la Fase 0 completamente verificada.
- Fases 1–4 no iniciadas; sus rutas declaran el estado y no ofrecen acciones falsas.
