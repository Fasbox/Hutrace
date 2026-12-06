# Hutrace

Espacio privado para gestionar proyectos freelance. Incluye acceso con Google y gestión de clientes, proyectos y tareas desde escritorio y móvil.

El estado de cada entrega está en `docs/DEVELOPMENT_STATUS.md`.

## Requisitos

- Node.js 22.12 o posterior (probado con 22.20.0).
- npm 10 o posterior.
- Docker Desktop es opcional y solo se usa al ejecutar Supabase en tu PC.
- Un proyecto Supabase, Google OAuth y Cloudflare Pages para la validación en línea.

## Inicio local

```powershell
npm.cmd ci
npm.cmd run dev
```

Puedes conectar Vite a Supabase alojado con las dos variables públicas de `.env.example` en `.env.local`. Para publicar, configurar Google y validar las migraciones por CI, sigue la [guía de Cloudflare Pages y validación de la Fase 0](docs/DEPLOYMENT.md).

## Calidad

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test
npm.cmd run test:e2e
npm.cmd run build
```

GitHub Actions ejecuta también las pruebas de base de datos y publica los tipos generados. Para repetir `db:test` en tu PC, primero arranca un Supabase local.

Consulta [despliegue](docs/DEPLOYMENT.md), [seguridad](docs/SECURITY.md) y [arquitectura](docs/ARCHITECTURE.md).
