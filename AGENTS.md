# Guía para agentes

## Alcance actual

ProjectHub se desarrolla por fases. Lee `docs/DEVELOPMENT_STATUS.md` antes de cambiar código y no avances de fase sin autorización. Nunca presentes mocks, rutas vacías o botones inoperantes como funcionalidad terminada.

## Reglas técnicas

- Mantén TypeScript estricto y módulos orientados a funcionalidades.
- Centraliza acceso a Supabase en `src/lib` o repositorios de cada feature.
- Toda tabla privada nueva debe incluir propietario, RLS denegada por defecto, restricciones relacionales y pruebas de acceso.
- No uses `service_role`, secretos OAuth ni credenciales privadas en el navegador o repositorio.
- Conserva Storage privado y referencias permanentes por UUID; nunca persistas URLs firmadas.
- Usa eliminación lógica salvo una purga explícita y confirmada.
- Añade migraciones nuevas; no reescribas una migración ya desplegada.
- Usa tokens de `src/styles/globals.css` y componentes accesibles de `src/components/ui`.
- No introduzcas dependencias de pago ni acoplamiento exclusivo a Vercel.

## Verificación mínima

Ejecuta lint, typecheck, pruebas afectadas y build. Si Docker está disponible, ejecuta `npm run db:reset` y `npm run db:test`. Registra resultados reales y bloqueos en `docs/DEVELOPMENT_STATUS.md`.
