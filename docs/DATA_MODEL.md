# Modelo de datos

La fuente es `supabase/migrations/20261205000100_initial_foundation.sql`.

| Dominio | Tablas | Relaciones clave |
|---|---|---|
| Identidad | `profiles`, `user_preferences`, `private.authorized_owners` | Un único UUID de `auth.users` |
| Gestión | `clients`, `projects`, `tasks`, `checklist_items`, `tags` | Cliente 1:N proyectos; proyecto 1:N tareas; tarea jerárquica |
| Contenido | `documents`, `task_documents`, `document_tags` | JSONB, texto extraído, revisión y árbol |
| Archivos | `attachments`, `task_attachments`, `document_attachments` | Un objeto físico, múltiples enlaces explícitos |
| Productividad | `journal_entries`, `resources`, `events`, `activity_logs` | Asociaciones con propietario consistente |

Todos los identificadores son UUID; PostgreSQL genera timestamps. Entidades recuperables usan `deleted_at`; proyectos/clientes añaden `archived_at`. No hay cascadas físicas de negocio. Fechas sin hora son `date`; instantes, `timestamptz`.

El progreso futuro contará tareas principales no eliminadas ni canceladas; no contará subtareas por separado.
