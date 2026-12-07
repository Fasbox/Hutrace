# Seguridad y aprovisionamiento

RLS protege los datos mediante el propietario autenticado. Los permisos limitan los campos que el cliente puede escribir y permiten quitar vínculos de tareas y documentos. El bucket privado exige una reserva vigente para la carga. El cliente solo puede borrar objetos de cargas huérfanas sin referencias. La purga definitiva solo se hace desde Papelera, con confirmación, y mediante funciones `security definer` que exigen propietario autorizado, elemento ya en la papelera y filtran por `user_id`. `restore_workspace` solo opera en un espacio vacío, descarta cualquier `user_id` del respaldo y usa el del propietario autenticado.

## Aprovisionar al propietario

1. Sigue [Despliegue](DEPLOYMENT.md) para migrar el proyecto alojado y configurar Google.
2. Deshabilita el acceso anónimo y los proveedores que no uses. Activa **Allow new users to sign up** solamente durante el aprovisionamiento.
3. Inicia sesión en Pages con tu cuenta de Google. La interfaz mostrará que esa cuenta todavía necesita autorización.
4. En **Authentication → Users**, confirma que el correo es el tuyo y copia su UUID.
5. En SQL Editor ejecuta con privilegios administrativos:

   ```sql
   insert into private.authorized_owners (user_id)
   values ('UUID-COPIADO');
   ```

6. Desactiva **Allow new users to sign up** y comprueba que tu usuario sigue en **Authentication → Users**.
7. Cierra sesión en Hutrace y entra otra vez con la misma cuenta. Prueba también en una ventana privada.

Desde la migración `20261207000700` se admiten varios propietarios: repite el `insert` con el UUID de cada cuenta que quieras autorizar. Cada propietario solo ve sus propios datos. Nunca autorices por correo desde React ni expongas `service_role`.

El cliente usa PKCE y borra al cerrar sesión los borradores guardados en ese navegador. Cada borrador se identifica con el propietario y el documento. El autoguardado aplica el contenido si coincide la revisión esperada y actualiza sus vínculos a archivos en la misma transacción.
