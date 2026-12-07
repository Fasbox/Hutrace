import { Archive, ArrowLeft, Pencil, RotateCcw, Star, Trash2 } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { TasksWorkspace } from '@/features/tasks/tasks-page'
import { Badge, Empty, LoadFailure, PageHeader } from '@/features/workspace/components'
import { labelFor, priority, progressByProject, projectStatus } from '@/features/workspace/model'
import { clientsQuery, projectLinksQuery, projectsQuery, tagsQuery, tasksQuery, updateProject } from '@/features/workspace/repository'
import { useChange } from '@/features/workspace/use-change'
import { ProjectEditor } from './project-editor'

const DocumentsWorkspace = lazy(() => import('@/features/documents/documents-page').then(({ DocumentsWorkspace }) => ({ default: DocumentsWorkspace })))
const FilesWorkspace = lazy(() => import('@/features/files/files-page').then(({ FilesWorkspace }) => ({ default: FilesWorkspace })))
const JournalPanel = lazy(() => import('@/features/productivity/journal-panel'))
const ResourcesPanel = lazy(() => import('@/features/productivity/resources-panel'))
const CalendarWorkspace = lazy(() => import('@/features/productivity/calendar-page').then(({ CalendarWorkspace }) => ({ default: CalendarWorkspace })))
const TimeWorkspace = lazy(() => import('@/features/time/time-page').then(({ TimeWorkspace }) => ({ default: TimeWorkspace })))
const FinanceWorkspace = lazy(() => import('@/features/finance/finance-page').then(({ FinanceWorkspace }) => ({ default: FinanceWorkspace })))
const views = { resumen: 'Resumen', tareas: 'Tareas', documentos: 'Documentos', archivos: 'Archivos', bitacora: 'Bitácora', recursos: 'Recursos', calendario: 'Calendario', tiempo: 'Tiempo', finanzas: 'Finanzas' }

export default function ProjectPage() {
  const { projectId } = useParams()
  const projects = useQuery(projectsQuery)
  const clients = useQuery(clientsQuery)
  const tasks = useQuery(tasksQuery)
  const links = useQuery(projectLinksQuery)
  const tags = useQuery(tagsQuery)
  const change = useChange()
  const [editing, setEditing] = useState(false)
  const [params, setParams] = useSearchParams()
  const panel = params.get('panel') ?? 'resumen'
  const project = projects.data?.find((entry) => entry.id === projectId)

  if (projects.isPending) return <RouteSkeleton />
  if (projects.isError) return <LoadFailure retry={() => void projects.refetch()} />
  if (!project) return <Empty title="Proyecto no disponible"><Button asChild variant="outline"><Link to="/proyectos">Ver proyectos</Link></Button></Empty>

  const client = clients.data?.find((entry) => entry.id === project.client_id)
  const progress = progressByProject(tasks.data ?? []).get(project.id)
  const selected = new Set(links.data?.filter((link) => link.project_id === project.id).map((link) => link.tag_id))
  const context = [['Descripción', project.description], ['Objetivos', project.objectives], ['Alcance', project.scope], ['Entregables', project.deliverables]] as const

  return (
    <div className="min-w-0">
      <Link to="/proyectos" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Proyectos</Link>
      <PageHeader title={project.name} {...(client ? { detail: client.name } : {})} action={
        project.deleted_at || project.archived_at ? (
          <Button variant="outline" disabled={change.busy} onClick={() => change.act(() => updateProject(project.id, project.deleted_at ? { deleted_at: null } : { archived_at: null }), ['projects'])}><RotateCcw className="size-4" />Recuperar</Button>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            <Button variant="outline" onClick={() => setEditing(true)}><Pencil className="size-4" />Editar</Button>
            <Button variant="ghost" size="icon" aria-label="Favorito" aria-pressed={project.is_favorite} disabled={change.busy} onClick={() => change.act(() => updateProject(project.id, { is_favorite: !project.is_favorite }), ['projects'])}><Star className={`size-4 ${project.is_favorite ? 'fill-current text-primary' : ''}`} /></Button>
            <Button variant="ghost" size="icon" aria-label="Archivar proyecto" disabled={change.busy} onClick={() => change.act(() => updateProject(project.id, { archived_at: new Date().toISOString() }), ['projects'])}><Archive className="size-4" /></Button>
            <Button variant="ghost" size="icon" aria-label="Enviar proyecto a la papelera" disabled={change.busy} onClick={() => {
              if (window.confirm('¿Enviar este proyecto a la papelera?')) change.act(() => updateProject(project.id, { deleted_at: new Date().toISOString() }), ['projects'])
            }}><Trash2 className="size-4 text-destructive" /></Button>
          </div>
        )
      } />
      {project.deleted_at && <Empty title="Este proyecto está en la papelera." detail="Recupéralo para consultar sus tareas." />}
      {!project.deleted_at && <>
        <div className="mb-5 flex flex-wrap gap-1 border-b border-border pb-2" role="group" aria-label="Vistas del proyecto">
          {Object.entries(views).map(([value, label]) => <Button key={value} variant={panel === value ? 'secondary' : 'ghost'}
            aria-pressed={panel === value} onClick={() => setParams(value === 'resumen' ? {} : { panel: value })}>{label}</Button>)}
        </div>
        {panel === 'tareas' ? <TasksWorkspace key={project.id} projectId={project.id} /> : panel === 'documentos' ? (
          <Suspense fallback={<RouteSkeleton />}><DocumentsWorkspace key={project.id} projectId={project.id} readOnly={Boolean(project.archived_at)} /></Suspense>
        ) : panel === 'bitacora' ? (
          <Suspense fallback={<RouteSkeleton />}><JournalPanel key={project.id} projectId={project.id} readOnly={Boolean(project.archived_at)} /></Suspense>
        ) : panel === 'recursos' ? (
          <Suspense fallback={<RouteSkeleton />}><ResourcesPanel key={project.id} projectId={project.id} readOnly={Boolean(project.archived_at)} /></Suspense>
        ) : panel === 'calendario' ? (
          <Suspense fallback={<RouteSkeleton />}><CalendarWorkspace key={project.id} projectId={project.id} readOnly={Boolean(project.archived_at)} /></Suspense>
        ) : panel === 'tiempo' ? (
          <Suspense fallback={<RouteSkeleton />}><TimeWorkspace key={project.id} projectId={project.id} readOnly={Boolean(project.archived_at)} /></Suspense>
        ) : panel === 'finanzas' ? (
          <Suspense fallback={<RouteSkeleton />}><FinanceWorkspace key={project.id} projectId={project.id} readOnly={Boolean(project.archived_at)} /></Suspense>
        ) : panel === 'archivos' ? (
          <Suspense fallback={<RouteSkeleton />}><FilesWorkspace key={project.id} projectId={project.id} readOnly={Boolean(project.archived_at)} /></Suspense>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)]">
            <section className="grid content-start gap-4">
              {context.map(([label, value]) => value && <div key={label} className="rounded-lg border border-border bg-card p-4"><h2 className="font-semibold">{label}</h2><p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">{value}</p></div>)}
              {!context.some(([, value]) => value) && <Empty title="Este proyecto aún no tiene descripción" />}
            </section>
            <aside className="grid content-start gap-3 rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap gap-2">
                <Badge>{labelFor(projectStatus, project.status)}</Badge>
                <Badge>{labelFor(priority, project.priority)}</Badge>
                {project.archived_at && <Badge>Archivado</Badge>}
              </div>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <dt className="text-muted-foreground">Inicio</dt><dd>{project.start_date ?? '—'}</dd>
                <dt className="text-muted-foreground">Entrega</dt><dd>{project.estimated_end_date ?? '—'}</dd>
                {project.completed_at && <><dt className="text-muted-foreground">Finalizado</dt><dd>{new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota' }).format(new Date(project.completed_at))}</dd></>}
              </dl>
              <div className="grid gap-1 border-t border-border pt-3">
                <h2 className="text-sm font-semibold">Avance</h2>
                {progress ? (
                  <><p className="text-sm text-muted-foreground">{progress.done} de {progress.total} tareas completadas</p><progress className="h-2 w-full accent-primary" aria-label="Avance" value={progress.done} max={progress.total} /></>
                ) : <p className="text-sm text-muted-foreground">{tasks.isSuccess ? 'Aún no hay tareas principales.' : tasks.isError ? 'No se pudo consultar el avance.' : 'Cargando…'}</p>}
              </div>
              {selected.size > 0 && <div className="flex flex-wrap gap-1">{tags.data?.filter((tag) => selected.has(tag.id)).map((tag) => <Badge key={tag.id}>{tag.name}</Badge>)}</div>}
            </aside>
          </div>
        )}
      </>}
      {editing && <ProjectEditor project={project} onClose={() => setEditing(false)} />}
    </div>
  )
}
