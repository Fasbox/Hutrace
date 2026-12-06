# Almacenamiento

`private-files` es privado, limita 20 MiB y acepta PDF, DOCX/XLSX/PPTX, texto/Markdown/CSV/JSON/XML, PNG/JPEG/WEBP/GIF y ZIP. SVG, HTML activo, ejecutables y tipos desconocidos se rechazan.

Ruta física: `users/{user_id}/{file_id}`; el nombre original es metadato. Las políticas comprueban bucket, propietario y ruta. No se persisten URLs firmadas. No hay borrado cliente hasta que Fase 2 compruebe referencias y purga segura.

El presupuesto preventivo es 900 MB, aviso al 80%; Supabase Free documenta 1 GB de Storage. En Fase 2 se implementarán reservas, reconciliación y SHA-256. El presupuesto no es garantía atómica entre PostgreSQL y Storage.

MIME/extensión/tamaño no equivalen a antivirus. Formatos no previsualizables se descargan sin renderizado activo y no se envían a terceros.
