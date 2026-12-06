import { CalendarDays, Columns3, List, Table2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { Badge, CreateButton, Empty, Field, Input, LoadFailure, Options, PageHeader, Select } from '@/features/workspace/components'
import { isOverdue, labelFor, normalizeSearch, priority, taskStatus, type Task } from '@/features/workspace/model'
import { placeTask, projectsQuery, tagsQuery, taskLinksQuery, tasksQuery } from '@/features/workspace/repository'
import { useChange } from '@/features/workspace/use-change'
import { Kanban } from './kanban'
import { TaskCalendar } from './task-calendar'
import { TaskEditor } from './task-editor'

const viewItems = [
  { id: 'list', label: 'Lista', icon: List },
  { id: 'table', label: 'Tabla', icon: Table2 },
  { id: 'board', label: 'Kanban', icon: Columns3 },
  { id: 'calendar', label: 'Calendario', icon: CalendarDays },
] as const
const weights: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 }

export default function TasksPage() {
  return <><PageHeader title="Mis tareas" detail="Consulta y organiza tus pendientes por proyecto." /><TasksWorkspace /></>
}

export function TasksWorkspace({ projectId }: { projectId?: string }) {
  const projects = useQuery(projectsQuery)
  const tasks = useQuery(tasksQuery)
  const tags = useQuery(tagsQuery)
  const links = useQuery(taskLinksQuery)
  const change = useChange()
  const [searchParams, setSearchParams] = useSearchParams()
  const [view, setView] = useState<(typeof viewItems)[number]['id']>('list')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [selectedPriority, setPriority] = useState('')
  const [selectedProject, setProject] = useState('')
  const [selectedTag, setTag] = useState('')
  const [dueFrom, setDueFrom] = useState('')
  const [dueTo, setDueTo] = useState('')
  const [sort, setSort] = useState('')
  const [overdue, setOverdue] = useState(false)
  const show = searchParams.get('tarea')
  const create = searchParams.has('nuevo')
  const parentKey = searchParams.get('subtarea')
  const realProjects = projects.data ?? []
  const activeProjects = realProjects.filter((project) => !project.archived_at && !project.deleted_at)
  const activeIds = new Set(activeProjects.map((project) => project.id))
  const related = (tasks.data ?? []).filter((task) => projectId ? task.project_id === projectId : activeIds.has(task.project_id))
  const editing = related.find((task) => task.id === show)
  const parent = related.find((task) => task.id === parentKey)
  const query = normalizeSearch(search)
  const filtered = related.filter((task) =>
    (!task.parent_id || query || selectedTag || view === 'calendar' || overdue) &&
    (!status || task.status === status) &&
    (!selectedPriority || task.priority === selectedPriority) &&
    (Boolean(projectId) || !selectedProject || task.project_id === selectedProject) &&
    (!selectedTag || links.data?.some((link) => link.task_id === task.id && link.tag_id === selectedTag)) &&
    (!dueFrom || task.due_date && task.due_date >= dueFrom) &&
    (!dueTo || task.due_date && task.due_date <= dueTo) &&
    (!overdue || isOverdue(task)) &&
    (!query || normalizeSearch(`${task.title} ${task.plain_text}`).includes(query)))
  const sorted = [...filtered].sort((a, b) => {
    if (sort === 'priority') return (weights[a.priority] ?? 4) - (weights[b.priority] ?? 4)
    if (sort === 'due') return (a.due_date ?? '9999-12-31').localeCompare(b.due_date ?? '9999-12-31')
    return 0
  })
  const writable = !projectId || activeIds.has(projectId)

  function setPanel(key?: string, value?: string) {
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous)
      params.delete('nuevo')
      params.delete('tarea')
      params.delete('subtarea')
      if (key && value) params.set(key, value)
      return params
    }, { replace: true })
  }
  const open = (id: string) => setPanel('tarea', id)

  function move(task: Task, next: string, before?: string | null) {
    if (writable && !change.busy) change.act(() => placeTask(task.id, next, before), ['tasks'])
  }

  if (tasks.isPending || projects.isPending) return <RouteSkeleton />
  if (tasks.isError || projects.isError) return <LoadFailure retry={() => { void tasks.refetch(); void projects.refetch() }} />
  if (!projectId && !activeProjects.length) {
    return <Empty title="Aún no tienes tareas" detail="Crea un proyecto para empezar a organizar tus pendientes."><Button asChild><Link to="/proyectos?nuevo=1">Nuevo proyecto</Link></Button></Empty>
  }
  return (
    <section className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Vista de tareas">
          {viewItems.map((item) => (
            <Button key={item.id} type="button" variant={item.id === view ? 'secondary' : 'ghost'} size="sm" aria-pressed={view === item.id} onClick={() => setView(item.id)}><item.icon className="size-4" />{item.label}</Button>
          ))}
        </div>
        {writable && <CreateButton onClick={() => setPanel('nuevo', '1')}>Nueva tarea</CreateButton>}
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Input className="flex-1 sm:max-w-xs" aria-label="Buscar tareas" placeholder="Buscar por título o descripción…" value={search} onChange={(event) => setSearch(event.target.value)} />
        <Button type="button" variant={overdue ? 'secondary' : 'outline'} aria-pressed={overdue} onClick={() => setOverdue(!overdue)}>Vencidas</Button>
        <details className="w-full rounded-md border border-border px-3 py-2">
          <summary className="cursor-pointer text-sm font-medium">Filtros</summary>
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {!projectId && <Field label="Proyecto"><Select value={selectedProject} onChange={(event) => setProject(event.target.value)}><option value="">Todos</option>{activeProjects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</Select></Field>}
            <Field label="Estado"><Select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Todos</option><Options labels={taskStatus} /></Select></Field>
            <Field label="Prioridad"><Select value={selectedPriority} onChange={(event) => setPriority(event.target.value)}><option value="">Todas</option><Options labels={priority} /></Select></Field>
            <Field label="Etiqueta"><Select value={selectedTag} disabled={tags.isError || links.isError} onChange={(event) => setTag(event.target.value)}><option value="">Todas</option>{tags.data?.map((tag) => <option key={tag.id} value={tag.id}>{tag.name}</option>)}</Select></Field>
            <Field label="Vence desde"><Input type="date" value={dueFrom} onChange={(event) => setDueFrom(event.target.value)} /></Field>
            <Field label="Vence hasta"><Input type="date" value={dueTo} onChange={(event) => setDueTo(event.target.value)} /></Field>
            {(view === 'list' || view === 'table') && <Field label="Ordenar por"><Select value={sort} onChange={(event) => setSort(event.target.value)}><option value="">Posición</option><option value="priority">Prioridad</option><option value="due">Vencimiento</option></Select></Field>}
          </div>
        </details>
      </div>
      {view === 'board' && <Kanban tasks={filtered.filter((task) => !task.parent_id)} projects={projectId ? [] : realProjects} open={open} move={move} disabled={change.busy || !writable} />}
      {view === 'calendar' && <TaskCalendar tasks={filtered} open={open} />}
      {(view === 'list' || view === 'table') && (
        sorted.length ? (
          <div className="overflow-auto rounded-lg border border-border">
            {view === 'table' ? (
              <table className="w-full min-w-125 text-left text-sm">
                <thead className="bg-muted text-xs text-muted-foreground"><tr><th className="p-3">Tarea</th><th className="p-3">Estado</th><th className="p-3">Prioridad</th><th className="p-3">Vence</th></tr></thead>
                <tbody className="divide-y divide-border">{sorted.map((task) => (
                  <tr key={task.id}>
                    <td className="p-3"><button type="button" onClick={() => open(task.id)} className="break-all text-left font-medium hover:underline">{task.title}</button></td>
                    <td className="p-3"><Badge>{labelFor(taskStatus, task.status)}</Badge></td>
                    <td className="p-3">{labelFor(priority, task.priority)}</td>
                    <td className="whitespace-nowrap p-3">{task.due_date ?? '—'}</td>
                  </tr>
                ))}</tbody>
              </table>
            ) : (
              <ul className="divide-y divide-border">{sorted.map((task) => (
                <li key={task.id} className="flex flex-wrap items-center gap-2 px-3 py-3">
                  <button type="button" className="min-w-32 flex-1 break-all text-left text-sm font-medium hover:underline" onClick={() => open(task.id)}>{task.title}</button>
                  {task.due_date && <span className="text-xs text-muted-foreground">{task.due_date}</span>}
                  {isOverdue(task) && <Badge tone="danger">Vencida</Badge>}
                  <Badge>{labelFor(priority, task.priority)}</Badge>
                  <Select aria-label={`Estado de ${task.title}`} value={task.status} disabled={change.busy || !writable} className="w-auto min-w-28 text-xs" onChange={(event) => move(task, event.target.value)}><Options labels={taskStatus} /></Select>
                </li>
              ))}</ul>
            )}
          </div>
        ) : <Empty title="No hay tareas en esta vista" detail={writable ? 'Crea una tarea o ajusta los filtros.' : undefined} />
      )}
      {(editing || writable && (create || parent)) && (
        <TaskEditor key={editing?.id ?? parent?.id ?? 'new'} task={editing} parent={parent} project={projectId ?? (selectedProject || undefined)}
          projects={realProjects} tasks={related} onClose={() => setPanel()} onOpen={open} onChild={(task) => setPanel('subtarea', task.id)} />
      )}
    </section>
  )
}
