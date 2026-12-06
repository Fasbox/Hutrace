import { LockKeyhole, ShieldCheck } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { isSupabaseConfigured } from '@/lib/env'
import { useAuth } from './auth-context'

export function LoginPage() {
  const { session, isAuthorized, isLoading, error, signInWithGoogle, signOut } = useAuth()
  if (!isLoading && session && isAuthorized) return <Navigate to="/inicio" replace />
  return (
    <main className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1fr)_minmax(420px,0.72fr)]">
      <section className="hidden border-r border-border bg-muted/40 p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3 text-sm font-semibold"><span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">PH</span>ProjectHub</div>
        <div className="max-w-xl space-y-5"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Workspace privado</p><h1 className="text-balance text-5xl font-semibold leading-tight tracking-tight">Tus proyectos, decisiones y entregables en un solo lugar.</h1><p className="max-w-lg text-lg leading-8 text-muted-foreground">Una base segura y enfocada para gestionar trabajo freelance sin ruido ni colaboración innecesaria.</p></div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><ShieldCheck className="size-4" />Protegido por Supabase Auth y PostgreSQL RLS</div>
      </section>
      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm space-y-8">
          <div className="space-y-3"><div className="grid size-11 place-items-center rounded-xl border border-border bg-muted"><LockKeyhole className="size-5" /></div><h2 className="text-2xl font-semibold tracking-tight">Acceso privado</h2><p className="leading-6 text-muted-foreground">Inicia sesión con la única cuenta de Google autorizada.</p></div>
          {error && <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</div>}
          {!isSupabaseConfigured && <div className="rounded-lg border border-border bg-muted p-3 text-sm text-muted-foreground">Copia <code>.env.example</code> a <code>.env.local</code> y añade las credenciales públicas del proyecto.</div>}
          {session && !isAuthorized ? <Button variant="outline" className="w-full" onClick={() => void signOut()}>Cerrar sesión no autorizada</Button> : <Button className="w-full" disabled={!isSupabaseConfigured || isLoading} onClick={() => void signInWithGoogle()}>{isLoading ? 'Comprobando sesión…' : 'Continuar con Google'}</Button>}
          <p className="text-center text-xs leading-5 text-muted-foreground">No se admiten registros públicos ni acceso de clientes.</p>
        </div>
      </section>
    </main>
  )
}
