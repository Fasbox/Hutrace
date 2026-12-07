# Estado de desarrollo

Última actualización: 2026-12-06 (America/Bogota).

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

La persona propietaria confirmó que pudo entrar desde su navegador.

## Fase 1 en validación

- Hutrace es la marca de la interfaz. Inicio muestra las tareas con vencimientos hasta hoy y los proyectos en curso.
- Clientes con contacto, notas, proyectos asociados y archivo. Proyectos con cliente, alcance, entregables, favoritos, archivo, recuperación y progreso.
- Tareas por proyecto o globales, subtareas, checklist, etiquetas, descripción con vista previa, prioridades, filtros, lista, tabla, Kanban y calendario de vencimientos.
- La migración `20261205000200` añade etiquetas de proyecto y operaciones atómicas para ordenar, mover, duplicar y retirar tareas. Mover una tarea conserva las subtareas y los enlaces existentes. Duplicar crea una tarea pendiente, copia el checklist sin marcar y copia las etiquetas.
- La instalación de dnd-kit y react-markdown conservó cero alertas en la auditoría de npm. Las dependencias nuevas declaran licencia MIT.
- El borrador de Fase 1 pasó los trabajos `web` y `database` en GitHub Actions. La base aislada aplicó ambas migraciones, ejecutó 35 comprobaciones pgTAP y generó los tipos incorporados al cliente. En local pasaron lint, typecheck, compilación, 7 pruebas de Vitest y 6 casos de Playwright.
- El entorno alojado sigue en Fase 0. La versión de Fase 1 quedó en revisión en el [PR #1](https://github.com/Fasbox/Hutrace/pull/1).

## Fase 2 validada en el entorno de pruebas

- Documentos globales y por proyecto con árboles de páginas, menú de bloques, tablas, avisos, desplegables, código resaltado, índice por encabezados y enlaces internos.
- Autoguardado por revisión con guardado tras una pausa de 1,5 segundos, borradores por usuario y documento, reintento y resolución explícita de conflictos.
- Biblioteca de archivos por proyecto y global, carga directa, consumo, carpetas virtuales, búsqueda por nombre y carpeta, descargas, vistas previas de imágenes y PDF, papelera y restauración. Los documentos y las tareas pueden reutilizar archivos existentes.
- Pasaron lint, typecheck, compilación, 10 pruebas unitarias y 6 pruebas de acceso en Chromium de escritorio y móvil. CI aplicó las migraciones en Supabase temporal, pasó 61 comprobaciones pgTAP y generó los tipos del cliente. En ese mismo entorno pasaron los 2 recorridos autenticados, uno por tamaño de pantalla, con edición, imagen pegada, descarga privada, vista previa de PDF y restauración.
- El editor y la vista previa cargan sus paquetes al abrirlos. La compilación todavía advierte sobre el tamaño del paquete principal y el del editor.
- El [PR #2](https://github.com/Fasbox/Hutrace/pull/2) se basa en la Fase 1. La publicación queda pendiente.

## Fase 3 validada en CI (rama `fase-3-hutrace`)

- Migración `20261206000300`: relaciones de la bitácora, `search_workspace` (sin acentos y por prefijo), `convert_note`, `commitment_to_task`, restricciones de recursos y eventos, y registro de actividad sin contenido.
- Interfaz: notas rápidas (`/notas`, sobre el editor de documentos), bitácora, recursos y calendario por proyecto, calendario global (`/calendario`), Inicio con eventos, compromisos y actividad reciente, y paleta Ctrl/Cmd+K con búsqueda real.
- CI aplicó la migración en Supabase temporal y pasó pgTAP y los recorridos autenticados de bitácora, recursos, calendario, notas y paleta. El primer intento de CI de Codex había fallado porque la prueba pgTAP insertaba `id` en `journal_entries`; se corrigió la prueba, no la migración.
- Vitest cubre el modelo de calendario (zona de Bogotá, rangos de varios días, cuadrícula mensual).

## Fase 4 en curso (misma rama, validada en CI)

- **Papelera** (`/papelera`): lista elementos eliminados de todo el espacio. Restaurar valida el padre (`restore_trashed`, `set_document_trash`). Eliminar definitivamente (`purge_trashed`, `begin_file_purge`/`finish_file_purge`) pide confirmación, filtra por propietario, exige estar en la papelera y borra ramas completas de tareas y páginas. Los archivos borran primero el objeto físico y luego el registro. Los proyectos solo se purgan cuando no queda contenido.
- **Respaldo**: Configuración exporta datos (JSON versionado con manifiesto y SHA-256) y archivos por lotes de 64 MiB con verificación de integridad. Se añadió `fflate` (MIT).
- **Restauración**: `restore_workspace` reconstruye todo en una transacción y solo en un espacio vacío; el navegador verifica hashes antes de enviar nada y luego sube los originales por el flujo de reserva existente. Detalles en `docs/BACKUP_AND_RECOVERY.md`.
- **Rendimiento**: el paquete principal bajó de 735 kB a 223 kB (67 kB gzip) separando React, Supabase y TanStack Query. El editor por bloques (1,04 MB, 316 kB gzip) y la vista de PDF siguen cargándose solo al abrirlos; el límite de aviso de Vite se fijó en 1100 kB por esa razón.
- **Responsive y accesibilidad**: una prueba de Playwright recorre las 10 rutas privadas en claro y oscuro, en escritorio y móvil, y exige cero desbordamiento horizontal y cero violaciones axe WCAG A/AA graves o críticas (`@axe-core/playwright`, MPL-2.0, solo desarrollo).
- **Seguridad**: `npm audit` sin vulnerabilidades. No se subieron secretos (`.env.local` está ignorado). Las funciones nuevas son `security definer` con `search_path` vacío, ejecución solo para `authenticated` y comprobación de propietario autorizado.

## Fase 5 en curso (rama `fase-3-hutrace`)

Implementado con migración, pruebas pgTAP y cliente:

- Control de tiempo (`20261207000300`, pgTAP 007): un temporizador activo por usuario, máximo 24 h, papelera y restauración.
- Historial de versiones de documentos (`20261207000400`, pgTAP 008): instantánea cada 10 min como mínimo, máximo 50, restauración.
- Finanzas por proyecto (`20261207000500`, pgTAP 009): tarifas, ingresos y gastos por moneda.
- Alertas de cabecera (solo cliente, prueba unitaria `alerts-model`).
- Tareas recurrentes (`20261207000600`, pgTAP 010): al completar se crea la siguiente ocurrencia.

Verificación real (commit `4000e78`, CI en verde): lint, typecheck, 39 pruebas unitarias, build, pgTAP 001–010 y e2e (incluye tiempo, versiones, finanzas y auditoría de accesibilidad en claro/oscuro, escritorio y móvil). Durante la validación se corrigieron: expectativa de 009, plan de 010, selectores ambiguos de e2e y un solape del cronómetro con el botón Detener en móvil. Sin e2e propio para recurrencia ni alertas. Las migraciones 20261207000100–0600 siguen sin aplicarse al Supabase alojado.

## Verificación real más reciente (commit `7f94763`)

- Local: lint, typecheck, build y 23 pruebas de Vitest correctas. En Windows, la primera ejecución de `npm run test` tras `lint` falla a veces con `Cannot read properties of undefined (reading 'config')`; la segunda pasa siempre. Se fijó `pool: 'forks'` y no se ha podido eliminar del todo.
- CI (GitHub Actions) en verde: `web` y `database`. pgTAP 001–006 (incluidas papelera, purga y restauración), Playwright autenticado en escritorio y móvil (documentos, archivos, bitácora, recursos, calendario, notas, paleta, papelera, purga de archivos, respaldo verificable, auditoría de rutas).
- No hay Docker local: `db:reset` y `db:test` solo se han ejecutado en CI.
- `src/types/database.generated.ts` incluye a mano las firmas de `restore_trashed`, `purge_trashed`, `begin_file_purge`, `finish_file_purge` y `restore_workspace`. Conviene reemplazarlo por el artefacto `database-types` de CI.

## Pendiente antes de producción

- Aplicar las migraciones `20261206000300`, `20261207000100` y `20261207000200` en Supabase alojado (ver `docs/DEPLOYMENT.md`) y probar un ciclo exportar-restaurar en un proyecto aislado.
- Probar manualmente Google OAuth real, lectores de pantalla y los anchos 320/390/768/1024/1440/1920 px.
- Exportación de documentos a Markdown y restauración que combine con datos existentes no están implementadas.
- Fase 5 (tiempo, finanzas, plantillas, versiones, recurrencia y avisos) no se ha iniciado.
