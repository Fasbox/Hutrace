import { Navigate } from 'react-router-dom'
import { useAuth } from './auth-context'

export function AuthCallbackPage() {
  const { session, isAuthorized, isLoading } = useAuth()
  if (isLoading) return <main className="grid min-h-dvh place-items-center"><p className="text-sm text-muted-foreground">Verificando identidad…</p></main>
  return <Navigate to={session && isAuthorized ? '/inicio' : '/login'} replace />
}
