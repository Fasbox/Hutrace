# Plan de pruebas

- Unitarias (Vitest/RTL): componentes, validación, cálculos y hooks.
- Integración (pgTAP/Supabase CLI): RLS, integridad, jerarquías, revisiones y Storage.
- E2E (Playwright): autenticación, flujos críticos y escritorio/móvil.
- Manual: Google OAuth real, lectores de pantalla, teclado y 320/390/768/1024/1440/1920 px.

Cada entidad privada debe probar propietario autorizado, autenticado no autorizado, anónimo, cambio de `user_id`, relación cruzada y acceso directo. Las pruebas iniciales cubren visibilidad por rol, privacidad y límite del bucket, escritura de clientes, propiedad inmutable, relación cruzada y rechazo de carga para una cuenta no autorizada. Cuando se implemente la biblioteca, añade pruebas HTTP de Storage para MIME, tamaño y URLs firmadas.

Las pruebas de gestión cubren el orden persistente, el movimiento con subtareas, la edición atómica, la duplicación de checklists y etiquetas, la eliminación lógica y la denegación a otra cuenta. Las pruebas de interfaz usan datos sintéticos para comprobar que Inicio abre el formulario de proyecto y que el Kanban permite cambiar el estado con un selector.

Una fase exige lint, typecheck, unitarias, integración aplicable, E2E disponible y build con código 0. Un bloqueo ambiental se registra; no se sustituye por un resultado supuesto.
