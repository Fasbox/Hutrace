# Plan de pruebas

- Unitarias (Vitest/RTL): componentes, validación, cálculos y hooks.
- Integración (pgTAP/Supabase CLI): RLS, integridad, jerarquías, revisiones y Storage.
- E2E (Playwright): autenticación, flujos críticos y escritorio/móvil.
- Manual: Google OAuth real, lectores de pantalla, teclado y 320/390/768/1024/1440/1920 px.

Cada entidad privada debe probar propietario autorizado, autenticado no autorizado, anónimo, cambio de `user_id`, relación cruzada y acceso directo. Las pruebas iniciales cubren visibilidad por rol, privacidad y límite del bucket, escritura de clientes, propiedad inmutable, relación cruzada y rechazo de carga para una cuenta no autorizada.

Las pruebas de gestión cubren el orden persistente, el movimiento con subtareas, la edición atómica, la duplicación de checklists y etiquetas, la eliminación lógica y la denegación a otra cuenta. Las pruebas de interfaz usan datos sintéticos para comprobar que Inicio abre el formulario de proyecto y que el Kanban permite cambiar el estado con un selector.

La Fase 2 añade pruebas de autoguardado serial, reintento y recuperación de borradores. Las pruebas SQL verifican ciclos, revisión esperada, enlaces persistentes, reservas, deduplicación, alcance por proyecto y permisos. El trabajo de base de datos también ejecuta Playwright contra el Supabase temporal con un propietario de prueba. El flujo de escritorio y móvil cubre edición por bloques, recuperación al recargar, subpáginas, imágenes pegadas, carga, descarga privada, vista previa de PDF y papelera.

Una fase exige lint, typecheck, unitarias, integración aplicable, E2E disponible y build con código 0. Un bloqueo ambiental se registra; no se sustituye por un resultado supuesto.
