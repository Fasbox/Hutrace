# Respaldo y recuperación

## Exportar

**Configuración → Respaldo** genera dos tipos de ZIP. Ninguno sale del navegador hacia terceros.

- **Datos** (`hutrace-datos-AAAA-MM-DD.zip`): `manifest.json` y un JSON por tabla en `data/`. Incluye clientes, proyectos, etiquetas, tareas, checklist, documentos, metadatos de archivos, enlaces, bitácora, recursos, eventos y actividad, además de lo que está en la papelera. Los identificadores UUID se conservan.
- **Archivos** (`hutrace-archivos-AAAA-MM-DD-001.zip`, …): los originales por lotes de hasta 64 MiB, en `files/<uuid>/<nombre>`. Cada lote lleva su propio manifiesto. Así nunca se carga todo el almacenamiento (hasta 900 MB) en memoria.

El manifiesto (`format: hutrace-backup`, `version: 1`) lista cada entrada con su SHA-256. Al exportar archivos se compara el hash descargado con el guardado en la base de datos y se cancela si no coincide.

## Restaurar

**Configuración → Restaurar respaldo** acepta el ZIP de datos y, opcionalmente, todos los ZIP de archivos.

1. El navegador verifica el formato, la versión y el SHA-256 de cada entrada. Si algo está dañado, no toca la base de datos.
2. La función `restore_workspace` inserta todo en una sola transacción, con los mismos UUID y el propietario actual. **Solo funciona en un espacio vacío**: si hay datos, se rechaza sin cambios.
3. Los archivos se registran como reservas y el navegador sube cada original a su ruta privada; `finish_attachment` comprueba tamaño y tipo. Los archivos que estaban en la papelera vuelven a ella.
4. Si faltan lotes, la pantalla indica cuántos originales faltan. Las reservas caducan a las 6 horas.

La actividad generada por la propia restauración se descarta y se sustituye por la del respaldo.

## Limitaciones

- No fusiona con datos existentes ni restaura sobre un espacio con contenido.
- Los documentos se exportan como JSON de bloques; no hay exportación a Markdown todavía.
- No incluye `profiles` ni `user_preferences`: se recrean al aprovisionar al propietario.
- Archivos en estado distinto de `ready` se restauran solo como metadatos cancelados.

## Prueba antes de producción

Exporta, crea un proyecto de Supabase aislado, aprovisiona al propietario y restaura. Comprueba los conteos que muestra la interfaz y abre un documento, una tarea y un archivo. `supabase db dump` y la descarga manual de objetos siguen sirviendo solo para desarrollo.

El respaldo no es automático ni usa servicios externos. Programa tus propias copias.
