# Arquitectura

La SPA React se distribuye como archivos estáticos. Supabase proporciona Auth, PostgREST/PostgreSQL y Storage. No existe backend independiente.

```text
Navegador → React Router / TanStack Query → supabase-js
                                         ├─ Auth (Google OAuth, PKCE)
                                         ├─ PostgreSQL (RLS + funciones atómicas)
                                         └─ Storage privado (políticas por ruta/UUID)
```

`features` contiene casos de uso; `components` layout/UI compartida; `lib` encapsula infraestructura. Las rutas se dividen con `React.lazy`. El acceso futuro se agrupará en repositorios por feature.

`private.authorized_owners` admite exactamente un UUID y no está expuesto a roles API. `public.is_authorized_owner()` es `SECURITY DEFINER`, tiene `search_path` vacío y solo compara `auth.uid()`. Todas las políticas exigen además propiedad de fila. Las relaciones usan claves compuestas `(id, user_id)`; tareas/documentos tienen triggers anticiclo; el guardado documental compara revisión en un único `UPDATE`.

Vite genera `dist/`. Cloudflare Pages sirve el fallback SPA integrado y aplica las cabeceras de `public/_headers`. La configuración estática de Vercel sigue disponible en `vercel.json`.
