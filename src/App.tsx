import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/app-shell'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { AuthCallbackPage } from '@/features/auth/auth-callback-page'
import { LoginPage } from '@/features/auth/login-page'
import { ProtectedRoute } from '@/features/auth/protected-route'

const FoundationPage = lazy(() => import('@/features/dashboard/foundation-page'))
const WorkspacePage = lazy(() => import('@/components/shared/workspace-page'))

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/inicio" replace />} />
          <Route path="/inicio" element={<Suspense fallback={<RouteSkeleton />}><FoundationPage /></Suspense>} />
          <Route path="/:section" element={<Suspense fallback={<RouteSkeleton />}><WorkspacePage /></Suspense>} />
          <Route path="*" element={<Navigate to="/inicio" replace />} />
        </Route>
      </Route>
    </Routes>
  )
}
