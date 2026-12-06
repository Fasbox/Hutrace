# Registro de decisiones

## ADR-001 — SPA estática y Supabase
React/Vite sin backend propio; RLS y SQL resuelven autorización/atomicidad con bajo costo y portabilidad.

## ADR-002 — Propietario privado
Una tabla singleton fuera de esquemas expuestos guarda el UUID; es más fuerte que comprobar correo cliente.

## ADR-003 — Integridad explícita
Claves foráneas compuestas con `user_id` y uniones específicas; sin referencias polimórficas libres.

## ADR-004 — TypeScript 6
El scaffold ofreció TypeScript 7, pero `typescript-eslint` 8.74 soporta `<6.1`; se fija 6.0 para no forzar peers.

## ADR-005 — Dependencias por fase
BlockNote, dnd-kit, FullCalendar y Recharts se instalan al usarse, evitando superficie prematura.

## ADR-006 — Hosting
Cloudflare Pages Free es el hosting elegido. GitHub aporta el código y Pages compila la SPA. Las migraciones y la configuración de Google se gestionan en Supabase.

## Licencias
Los manifiestos de dependencias directas se verificaron: MIT, Apache-2.0 o ISC; sin extensiones comerciales.
