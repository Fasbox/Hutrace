# Cloudflare Pages y validación de la Fase 0

Cloudflare Pages compila y sirve la interfaz desde GitHub. El navegador se conecta a Supabase alojado para autenticación, PostgreSQL y archivos. GitHub Actions levanta una base aislada para comprobar las migraciones y las políticas de acceso. Puedes usar este flujo sin instalar Docker en tu PC.

## 1. Subir el repositorio y conectar Pages

Crea un repositorio privado y vacío en GitHub. Revisa con `git status --short` qué vas a subir. Desde la raíz, guarda el primer commit y conecta el repositorio remoto:

```powershell
git add .
git diff --cached --stat
git commit -m "Inicializa Hutrace"
git remote add origin https://github.com/TU-USUARIO/TU-REPOSITORIO.git
git push -u origin main
```

En Cloudflare, abre **Workers & Pages → Create application → Continue to Pages → Import an existing Git repository**. Autoriza la integración de GitHub para el repositorio de Hutrace y usa los siguientes valores.

| Campo | Valor |
| --- | --- |
| Production branch | `main` |
| Framework preset | `React (Vite)` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | Raíz del repositorio |
| Variables de producción | Puedes dejarlas vacías en el primer build y completarlas en el paso 3 |

La versión de Node proviene de `.node-version`. Copia la URL que asigna Pages, por ejemplo `https://tu-proyecto.pages.dev`. Si aún faltan las variables de Supabase, el primer despliegue mostrará el acceso sin configurar. Los commits que subas a `main` generan nuevos despliegues de la interfaz. [Integración Git de Pages](https://developers.cloudflare.com/pages/get-started/git-integration/) · [Configuración de build](https://developers.cloudflare.com/pages/configuration/build-configuration/)

## 2. Verificar las migraciones y las políticas en GitHub

Abre **Actions → CI** en el repositorio y revisa la ejecución del primer push. El trabajo `database` ejecuta las migraciones y pgTAP en un Supabase temporal, y genera un archivo de tipos a partir de ese esquema. Cuando termine en verde, descarga `database-types` desde **Artifacts**. Extrae `database.generated.ts` en `src/types/` y añádelo en el siguiente commit. [Descargar artefactos en GitHub](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts)

## 3. Conectar Supabase alojado

Puedes crear un proyecto Supabase Free vacío en paralelo con los pasos anteriores. Copia su referencia, su URL `https://TU-REF.supabase.co` y la clave **Publishable**. Con las pruebas en verde, instala las dependencias con `npm.cmd ci` si hace falta y ejecuta estos comandos desde la raíz. Sustituye `TU-REF` por la referencia del proyecto.

```powershell
npx.cmd supabase login
npx.cmd supabase link --project-ref TU-REF
npx.cmd supabase db push --remote --dry-run
npx.cmd supabase db push --remote
```

Comprueba el destino y las migraciones en el ensayo antes de aplicarlas. Después verifica en Storage que `private-files` aparece como privado. Pages vuelve a compilar la interfaz en cada push a `main`; aplica las migraciones SQL mediante Supabase cuando cambie el esquema. [Migraciones de Supabase](https://supabase.com/docs/guides/deployment/database-migrations)

En Pages, añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` al entorno de producción y lanza un nuevo build. Estas variables quedan en el JavaScript público. Guarda el secreto OAuth en Supabase y conserva las credenciales administrativas fuera de GitHub y Pages.

## 4. Configurar Google y autorizar tu cuenta

1. En Google Cloud, abre **Google Auth Platform**. Completa **Branding** y **Audience**. Si tu cuenta personal usa audiencia externa en modo de pruebas, añade tu correo a **Test users**.
2. En **Clients**, crea un OAuth Client ID de tipo **Web application**. En **Authorized JavaScript origins**, añade `https://tu-proyecto.pages.dev`. En **Authorized redirect URIs**, pega la URL que muestra Supabase para Google, normalmente `https://TU-REF.supabase.co/auth/v1/callback`.
3. En Supabase, abre **Authentication → Sign In / Providers → Google**, actívalo y copia el Client ID y Client Secret allí. En **Authentication → URL Configuration**, configura Site URL con `https://tu-proyecto.pages.dev` y añade `https://tu-proyecto.pages.dev/auth/callback` a Redirect URLs.
4. Autoriza tu UUID y deshabilita nuevos registros siguiendo [Seguridad y aprovisionamiento](SECURITY.md).

Google devuelve el código a Supabase. Supabase redirige después a `/auth/callback` en Pages. Usa el mismo dominio de Pages durante todo el flujo. [Google OAuth en Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [URLs de retorno de Supabase](https://supabase.com/docs/guides/auth/redirect-urls)

## 5. Confirmar que la Fase 0 pasa

- Los trabajos `web` y `database` terminan en verde en GitHub Actions, y los tipos generados están en el repositorio.
- Tu cuenta puede iniciar sesión, recargar `/inicio` y cerrar sesión. En incógnito, abrir `/inicio` lleva a `/login`. Una cuenta distinta queda sin acceso. Si Google, en modo de pruebas, bloquea a esa segunda cuenta antes de llegar a Supabase, la comprobación del usuario autenticado no autorizado corresponde a `db:test`.
- Desde PowerShell, `curl.exe -I https://tu-proyecto.pages.dev/login` devuelve la página con `Content-Security-Policy` y `X-Robots-Tag`. La ruta `/auth/callback` carga la SPA. Pages usa el fallback a `index.html` cuando la compilación carece de un `404.html` de nivel raíz. [Rutas de Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/#single-page-application-spa-rendering) · [Cabeceras de Pages](https://developers.cloudflare.com/pages/configuration/headers/)

## Rollback

Restaura un despliegue anterior desde **Cloudflare Pages → Deployments**. Para PostgreSQL, usa una migración compensatoria probada y un respaldo previo.

## Desarrollo desde tu PC

Puedes conectar Vite al Supabase alojado copiando `.env.example` a `.env.local` y completando las dos variables públicas con los valores del proyecto. Para probar Google en local, autoriza exactamente el origen de Vite en Google y su ruta `/auth/callback` en Supabase. Las escrituras que hagas desde Vite con esa configuración afectan al proyecto alojado.

Docker Desktop es opcional. Instálalo si quieres levantar otra base en tu PC para ensayar cambios sin escribir en el proyecto alojado. En esa base, usa `npm.cmd run db:start`, `npm.cmd run db:test` y `npm.cmd run db:types`. `db:reset` borra los datos de la base local y se reserva para bases desechables. [Docker Desktop para Windows](https://docs.docker.com/desktop/setup/install/windows-install/)

## Actualizar el entorno alojado a una fase nueva

1. Exporta un respaldo desde **Configuración → Respaldo** (datos y archivos) y guárdalo fuera del navegador.
2. Confirma que CI está en verde en la rama que vas a publicar.
3. Revisa el ensayo: `npx.cmd supabase db push --remote --dry-run`. Deben aparecer solo las migraciones nuevas, en orden.
4. Aplica con `npx.cmd supabase db push --remote` y vuelve a abrir Hutrace. Las migraciones nunca se reescriben: un error se corrige con otra migración.
5. Verifica `private-files` como privado, abre Papelera y Configuración, y prueba un ciclo exportar-restaurar en un proyecto Supabase aislado antes de confiar en el respaldo.
6. Pages compila al hacer push a `main`; fusiona la rama solo después de aplicar las migraciones.
