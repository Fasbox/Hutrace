import { ArrowUpRight, Star } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { Badge, CreateButton, Empty, Input, LoadFailure, PageHeader } from '@/features/workspace/components'
import { labelFor, normalizeSearch, progressByProject, projectStatus, type Project } from '@/features/workspace/model'
import { clientsQuery, projectsQuery, tasksQuery, updateProject } from '@/features/workspace/repository'
import { useChange } from '@/features/workspace/use-change'
import { ProjectEditor } from './project-editor'

const views = { current: 'En curso', favorites: 'Favoritos', archived: 'Archivados', deleted: 'Papelera' }

function matchesView(project: Project, view: keyof typeof views) {
  if (view === 'deleted') return Boolean(project.deleted_at)
  if (project.deleted_at) return false
  if (view === 'archived') return Boolean(project.archived_at)
  return !project.archived_at && (view !== 'favorites' || project.is_favorite)
}

export default function ProjectsPage() {
  const projects = useQuery(projectsQuery)
  const clients = useQuery(clientsQuery)
  const tasks = useQuery(tasksQuery)
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [view, setView] = useState<keyof typeof views>('current')
  const navigate = useNavigate()
  const change = useChange()
  const progress = progressByProject(tasks.data ?? [])
  const shown = projects.data?.filter((project) => matchesView(project, view) &&
    normalizeSearch(project.name).includes(normalizeSearch(query))) ?? []

  return (
    <div>
      <PageHeader title="Proyectos" detail="Organiza tus encargos y consulta su avance." action={<CreateButton onClick={() => setParams({ nuevo: '1' })}>Nuevo proyecto</CreateButton>} />
      <div className="mb-5 flex flex-wrap gap-2">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Ver proyectos">
          {Object.entries(views).map(([key, label]) => (
            <Button key={key} variant={key === view ? 'secondary' : 'ghost'} size="sm" aria-pressed={view === key} onClick={() => setView(key as keyof typeof views)}>{label}</Button>
          ))}
        </div>
        <Input className="sm:ml-auto sm:max-w-xs" aria-label="Buscar proyectos" placeholder="Buscar proyectos…" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      {projects.isPending && <RouteSkeleton />}
      {projects.isError && <LoadFailure retry={() => void projects.refetch()} />}
      {projects.isSuccess && shown.length === 0 && <Empty title={query ? 'No encontramos proyectos' : 'No hay proyectos en esta vista'} />}
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-3">
        {shown.map((project) => {
          const counts = progress.get(project.id)
          const client = clients.data?.find((item) => item.id === project.client_id)
          return (
            <li key={project.id} className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link to={`/proyectos/${project.id}`} className="flex items-start gap-2 text-base font-semibold hover:underline">{project.icon && <span aria-hidden="true" className="shrink-0">{project.icon}</span>}<span className="min-w-0 break-all">{project.name}</span><ArrowUpRight className="mt-1 size-4 shrink-0 text-muted-foreground" /></Link>
                  {client && <p className="mt-1 truncate text-sm text-muted-foreground">{client.name}</p>}
                </div>
                {!project.deleted_at && <Button size="icon" variant="ghost" aria-pressed={project.is_favorite} aria-label={project.is_favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'} disabled={change.busy} onClick={() => change.act(() => updateProject(project.id, { is_favorite: !project.is_favorite }), ['projects'])}><Star className={`size-4 ${project.is_favorite ? 'fill-current text-primary' : ''}`} /></Button>}
              </div>
              {project.description && <p className="line-clamp-2 break-all text-sm text-muted-foreground">{project.description}</p>}
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                <Badge>{labelFor(projectStatus, project.status)}</Badge>
                <span className="text-xs text-muted-foreground">{counts ? `${counts.done}/${counts.total} tareas` : tasks.isSuccess ? 'Sin tareas' : tasks.isError ? 'Avance no disponible' : 'Cargando avance…'}</span>
              </div>
              {counts && <progress className="h-1.5 w-full accent-primary" aria-label="Avance del proyecto" value={counts.done} max={counts.total} />}
              {project.deleted_at && <Button variant="outline" size="sm" disabled={change.busy} onClick={() => change.act(() => updateProject(project.id, { deleted_at: null }), ['projects'])}>Recuperar</Button>}
            </li>
          )
        })}
      </ul>
      {params.has('nuevo') && <ProjectEditor onClose={() => setParams({}, { replace: true })} onCreated={(id) => void navigate(`/proyectos/${id}`, { replace: true })} />}
    </div>
  )
}
