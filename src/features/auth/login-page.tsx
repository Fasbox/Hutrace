import { LockKeyhole } from 'lucide-react'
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
        <div className="flex items-center gap-3 text-base font-semibold"><span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">H</span>Hutrace</div>
        <h1 className="max-w-xl text-balance text-5xl font-semibold leading-tight tracking-tight">Tus proyectos y tareas en un solo lugar.</h1>
        <span aria-hidden="true" />
      </section>
      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm space-y-8">
          <div className="space-y-3"><div className="flex items-center gap-2 font-semibold lg:hidden"><span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">H</span>Hutrace</div><div className="hidden size-11 place-items-center rounded-xl border border-border bg-muted lg:grid"><LockKeyhole className="size-5" /></div><h2 className="text-2xl font-semibold tracking-tight">Acceso privado</h2><p className="leading-6 text-muted-foreground">Entra con la cuenta de Google que usas en Hutrace.</p></div>
          {error && <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</div>}
          {session && !isAuthorized ? <Button variant="outline" className="w-full" onClick={() => void signOut()}>Cerrar sesión no autorizada</Button> : <Button className="w-full" disabled={!isSupabaseConfigured || isLoading} onClick={() => void signInWithGoogle()}>{isLoading ? 'Comprobando sesión…' : 'Continuar con Google'}</Button>}
        </div>
      </section>
    </main>
  )
}
