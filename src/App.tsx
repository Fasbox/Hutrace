import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/app-shell'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { AuthCallbackPage } from '@/features/auth/auth-callback-page'
import { LoginPage } from '@/features/auth/login-page'
import { ProtectedRoute } from '@/features/auth/protected-route'

const HomePage = lazy(() => import('@/features/dashboard/home-page'))
const ClientsPage = lazy(() => import('@/features/clients/clients-page'))
const ProjectsPage = lazy(() => import('@/features/projects/projects-page'))
const ProjectPage = lazy(() => import('@/features/projects/project-page'))
const TasksPage = lazy(() => import('@/features/tasks/tasks-page'))
const SettingsPage = lazy(() => import('@/features/settings/settings-page'))
const DocumentsPage = lazy(() => import('@/features/documents/documents-page'))
const FilesPage = lazy(() => import('@/features/files/files-page'))
const NotesPage = lazy(() => import('@/features/documents/documents-page').then(({ NotesPage }) => ({ default: NotesPage })))
const TimePage = lazy(() => import('@/features/time/time-page'))
const FinancePage = lazy(() => import('@/features/finance/finance-page'))
const TrashPage = lazy(() => import('@/features/trash/trash-page'))
const CalendarPage = lazy(() => import('@/features/productivity/calendar-page'))

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/inicio" replace />} />
          <Route path="/inicio" element={<Suspense fallback={<RouteSkeleton />}><HomePage /></Suspense>} />
          <Route path="/clientes" element={<Suspense fallback={<RouteSkeleton />}><ClientsPage /></Suspense>} />
          <Route path="/proyectos" element={<Suspense fallback={<RouteSkeleton />}><ProjectsPage /></Suspense>} />
          <Route path="/proyectos/:projectId" element={<Suspense fallback={<RouteSkeleton />}><ProjectPage /></Suspense>} />
          <Route path="/tareas" element={<Suspense fallback={<RouteSkeleton />}><TasksPage /></Suspense>} />
          <Route path="/documentos" element={<Suspense fallback={<RouteSkeleton />}><DocumentsPage /></Suspense>} />
          <Route path="/notas" element={<Suspense fallback={<RouteSkeleton />}><NotesPage /></Suspense>} />
          <Route path="/calendario" element={<Suspense fallback={<RouteSkeleton />}><CalendarPage /></Suspense>} />
          <Route path="/tiempo" element={<Suspense fallback={<RouteSkeleton />}><TimePage /></Suspense>} />
          <Route path="/finanzas" element={<Suspense fallback={<RouteSkeleton />}><FinancePage /></Suspense>} />
          <Route path="/papelera" element={<Suspense fallback={<RouteSkeleton />}><TrashPage /></Suspense>} />
          <Route path="/archivos" element={<Suspense fallback={<RouteSkeleton />}><FilesPage /></Suspense>} />
          <Route path="/configuracion" element={<Suspense fallback={<RouteSkeleton />}><SettingsPage /></Suspense>} />
          <Route path="*" element={<Navigate to="/inicio" replace />} />
        </Route>
      </Route>
    </Routes>
  )
}
