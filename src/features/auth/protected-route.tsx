import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './auth-context'

export function ProtectedRoute() {
  const { session, isAuthorized, isLoading } = useAuth()
  const location = useLocation()
  if (isLoading) return <main className="grid min-h-dvh place-items-center bg-background"><div className="size-7 animate-spin rounded-full border-2 border-muted border-t-primary" aria-label="Comprobando sesión" /></main>
  if (!session || !isAuthorized) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}
