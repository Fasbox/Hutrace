# Almacenamiento

`private-files` es privado, limita 20 MiB y acepta PDF, DOCX/XLSX/PPTX, texto/Markdown/CSV/JSON/XML, PNG/JPEG/WEBP/GIF y ZIP. SVG, HTML activo, ejecutables y tipos desconocidos se rechazan.

Los objetos usan la ruta `users/{user_id}/{file_id}`. El nombre original y la carpeta virtual son metadatos. Un archivo puede aparecer en la biblioteca de varios proyectos si se subió a esas bibliotecas o se vinculó a sus tareas o documentos. Las referencias en el editor usan el UUID del archivo. Las vistas previas y descargas obtienen el objeto con la sesión autenticada.

La reserva valida extensión, MIME, tamaño y espacio. La carga va directo a Storage. La confirmación lee los metadatos del objeto y reutiliza contenido con el mismo SHA-256 cuando corresponde. La pantalla de cargas pendientes permite confirmar una transferencia interrumpida, volver a subir el original o descartar un objeto sin referencias.

El presupuesto preventivo es 900 MB y la biblioteca avisa al 80 %. El cálculo suma objetos existentes y reservas vigentes aún sin objeto. Los archivos en papelera ocupan espacio hasta que los eliminas definitivamente desde **Papelera**: la base de datos prepara el registro, el navegador borra el objeto y luego se elimina el registro. La reserva y la transferencia son operaciones independientes de PostgreSQL y Storage.

Las imágenes admitidas se abren como objetos temporales del navegador. Los PDF se renderizan en un lienzo con PDF.js. Los demás formatos se descargan como originales. La validación verifica metadatos y límites. La aplicación realiza la vista previa en el navegador.
