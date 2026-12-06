# Respaldo y recuperación

La función pertenece a Fase 4. El formato previsto incluye manifiesto versionado, JSON estructurado, Markdown cuando sea fiel y originales por lotes. Conserva relaciones por UUID y no carga 900 MB en memoria.

Mientras tanto, `supabase db dump` y una descarga autenticada de objetos sirven solo para desarrollo; no sustituyen la exportación de producto. Antes de producción se probará en un proyecto aislado: exportar, restaurar, cargar archivos, reconciliar hashes/rutas y comprobar conteos. No hay borrado automático ni servicio externo.
