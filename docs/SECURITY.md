# Seguridad y aprovisionamiento

RLS es la frontera de datos; las rutas React no la sustituyen. `anon` no recibe privilegios; `authenticated` recibe SELECT/INSERT/UPDATE bajo políticas. DELETE físico queda revocado hasta implementar purga confirmada. Storage no tiene acceso público ni borrado cliente.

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
7. Cierra sesión en ProjectHub y entra otra vez con la misma cuenta. Prueba también en una ventana privada.

El índice singleton impide un segundo propietario. Nunca autorices por correo desde React ni expongas `service_role`.

El cliente usa PKCE, recuperación/refresco y borra borradores privados al salir. Validar extensión/MIME no equivale a antivirus. El stack local nunca debe exponerse públicamente. Las pruebas SQL no se ejecutaron inicialmente por falta de Docker.
