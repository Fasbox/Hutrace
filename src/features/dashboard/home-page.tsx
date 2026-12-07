import { ArrowRight, CalendarClock, CalendarDays, FolderKanban, HandCoins, History, ListChecks } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { Badge, CreateLink, Empty, LoadFailure, PageHeader } from '@/features/workspace/components'
import { isOverdue, labelFor, projectStatus, todayInBogota } from '@/features/workspace/model'
import { projectsQuery, tasksQuery } from '@/features/workspace/repository'
import { ActivityList } from '@/features/productivity/activity-list'
import { calendarItems } from '@/features/productivity/calendar-model'
import { commitmentsQuery, eventsQuery } from '@/features/productivity/repository'
import { dayLabel } from '@/features/productivity/format'

export default function HomePage() {
  const projects = useQuery(projectsQuery)
  const tasks = useQuery(tasksQuery)
  const events = useQuery(eventsQuery)
  const commitments = useQuery(commitmentsQuery)
  const plannedProjects = projects.data?.filter((project) => !project.deleted_at && !project.archived_at && !['completed', 'cancelled'].includes(project.status)) ?? []
  const activeProjects = new Set(plannedProjects.map((project) => project.id))
  const pending = tasks.data?.filter((task) => activeProjects.has(task.project_id) && !['completed', 'cancelled'].includes(task.status)) ?? []
  const today = todayInBogota()
  const due = pending.filter((task) => task.due_date && task.due_date <= today).sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''))
  const upcoming = calendarItems([], [], events.data ?? []).filter((item) => item.end >= today).slice(0, 5)
  const openCommitments = commitments.data?.filter((entry) => !entry.converted_task_id && activeProjects.has(entry.project_id)).slice(0, 5) ?? []
  const date = new Intl.DateTimeFormat('es-CO', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(today))

  return (
    <div>
      <p className="mb-1 text-sm capitalize text-muted-foreground">{date}</p>
      <PageHeader title="Inicio" action={<div className="flex flex-wrap gap-2">
        <CreateLink to="/proyectos?nuevo=1">Nuevo proyecto</CreateLink>
        {plannedProjects.length > 0 && <CreateLink to="/tareas?nuevo=1">Nueva tarea</CreateLink>}
        <CreateLink to="/notas?nuevo=1">Nueva nota</CreateLink>
        <CreateLink to="/calendario?nuevo=1">Nuevo evento</CreateLink>
      </div>} />
      {(projects.isPending || tasks.isPending) && <RouteSkeleton />}
      {(projects.isError || tasks.isError) && <LoadFailure retry={() => { void projects.refetch(); void tasks.refetch() }} />}
      {projects.isSuccess && tasks.isSuccess && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-semibold"><CalendarDays className="size-4 text-primary" />Para hoy</h2>
              <Link to="/tareas" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">Mis tareas <ArrowRight className="size-3" /></Link>
            </div>
            {due.length ? <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {due.slice(0, 6).map((task) => <li key={task.id}><Link to={`/tareas?tarea=${task.id}`} className="flex items-center gap-3 px-3 py-3 text-sm hover:bg-muted"><ListChecks className="size-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 truncate">{task.title}</span><Badge tone={isOverdue(task, today) ? 'danger' : 'default'}>{isOverdue(task, today) ? 'Vencida' : 'Hoy'}</Badge></Link></li>)}
            </ul> : <Empty title="Nada pendiente para hoy" />}
          </section>
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-semibold"><FolderKanban className="size-4 text-primary" />Proyectos en curso</h2>
              <Link to="/proyectos" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">Ver proyectos <ArrowRight className="size-3" /></Link>
            </div>
            {plannedProjects.length ? <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {plannedProjects.slice(0, 6).map((project) => <li key={project.id}><Link to={`/proyectos/${project.id}`} className="flex items-center gap-3 px-3 py-3 text-sm hover:bg-muted"><span className="size-2.5 shrink-0 rounded-full bg-primary" style={/^#[0-9a-f]{6}$/i.test(project.color ?? '') ? { backgroundColor: project.color ?? undefined } : undefined} /><span className="min-w-0 flex-1 truncate">{project.name}</span><Badge>{labelFor(projectStatus, project.status)}</Badge></Link></li>)}
            </ul> : <Empty title="Aún no tienes proyectos en curso" detail="Crea un proyecto para empezar a organizar tus tareas." />}
          </section>
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-semibold"><CalendarClock className="size-4 text-primary" />Próximos eventos</h2>
              <Link to="/calendario" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">Calendario <ArrowRight className="size-3" /></Link>
            </div>
            {events.isError ? <LoadFailure retry={() => void events.refetch()} /> : upcoming.length ? <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {upcoming.map((item) => <li key={item.id}><Link to={item.href} className="flex items-center gap-3 px-3 py-3 text-sm hover:bg-muted"><span className="min-w-0 flex-1 truncate">{item.title}</span><span className="text-xs text-muted-foreground">{dayLabel(item.start)}{item.time ? ' · ' + item.time : ''}</span></Link></li>)}
            </ul> : <Empty title="Sin eventos próximos" />}
          </section>
          <section>
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><HandCoins className="size-4 text-primary" />Compromisos por convertir</h2>
            {commitments.isError ? <LoadFailure retry={() => void commitments.refetch()} /> : openCommitments.length ? <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {openCommitments.map((entry) => <li key={entry.id}><Link to={`/proyectos/${entry.project_id}?panel=bitacora&entrada=${entry.id}`} className="flex items-center gap-3 px-3 py-3 text-sm hover:bg-muted"><span className="min-w-0 flex-1 truncate">{entry.title}</span></Link></li>)}
            </ul> : <Empty title="Sin compromisos pendientes" />}
          </section>
          <section className="lg:col-span-2">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><History className="size-4 text-primary" />Actividad reciente</h2>
            <ActivityList limit={8} />
          </section>
        </div>
      )}
    </div>
  )
}
