import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { Badge, CreateButton, Empty, Field, FormDialog, Input, LoadFailure, Options, PageHeader, Select, TextArea } from '@/features/workspace/components'
import { labelFor, todayInBogota, type Project } from '@/features/workspace/model'
import { projectsQuery, tasksQuery } from '@/features/workspace/repository'
import { useChange } from '@/features/workspace/use-change'
import type { TablesInsert } from '@/types/database.generated'
import { cn } from '@/lib/utils'
import { calendarItems, changePeriod, itemsForDay, periodDays, type CalendarItem, type CalendarView } from './calendar-model'
import { activeProject, bogotaInput, bogotaTimestamp, dayLabel, eventTypes, formText, fullDay, requiredText } from './format'
import { eventsQuery, saveEvent, trashItem, type CalendarEvent } from './repository'

const viewLabels: Record<CalendarView, string> = { month: 'Mes', week: 'Semana', agenda: 'Agenda' }
const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const monthLabel = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export default function CalendarPage() {
  return <><PageHeader title="Calendario" /><CalendarWorkspace /></>
}

export function CalendarWorkspace({ projectId, readOnly = false }: { projectId?: string; readOnly?: boolean }) {
  const [params, setParams] = useSearchParams()
  const today = todayInBogota()
  const [period, setPeriod] = useState(today)
  const [day, setDay] = useState(today)
  const [filterProject, setFilterProject] = useState('')
  const [created, setCreating] = useState(false)
  const creating = created || (!projectId && !readOnly && params.has('nuevo'))
  const [view, setView] = useState<CalendarView>(() => window.matchMedia('(max-width: 767px)').matches ? 'agenda' : 'month')
  const projects = useQuery(projectsQuery)
  const tasks = useQuery(tasksQuery)
  const events = useQuery(eventsQuery)
  const change = useChange()
  const selected = events.data?.find((event) => event.id === params.get('evento'))
  const scopedProject = projectId ?? filterProject

  function openEvent(id?: string) {
    const next = new URLSearchParams(params)
    if (id) next.set('evento', id)
    else next.delete('evento')
    setParams(next, { replace: true })
  }

  if (projects.isError || tasks.isError || events.isError) return <LoadFailure retry={() => { void projects.refetch(); void tasks.refetch(); void events.refetch() }} />
  if (projects.isPending || tasks.isPending || events.isPending) return <RouteSkeleton />
  const included = projects.data.filter((project) => !project.deleted_at && (scopedProject ? project.id === scopedProject : activeProject(project)))
  const projectKeys = new Set(included.map((project) => project.id))
  const projectNames = new Map(included.map((project) => [project.id, project.name]))
  const writable = projects.data.filter(activeProject)
  const items = calendarItems(tasks.data.filter((task) => projectKeys.has(task.project_id)), included,
    events.data.filter((event) => event.project_id ? projectKeys.has(event.project_id) : !scopedProject))
  const dates = periodDays(period, view)
  const periodName = view === 'month' ? dayLabel(period, monthLabel) : dayLabel(dates[0] ?? period) + ' – ' + dayLabel(dates.at(-1) ?? period)
  const shown = (view === 'month' ? [day] : dates).map((date) => ({ date, items: itemsForDay(items, date) })).filter((entry) => entry.items.length)
  const selectedReadOnly = readOnly || Boolean(selected?.project_id && !writable.some((project) => project.id === selected.project_id))

  function resetTo(date: string) {
    setPeriod(date)
    setDay(date)
  }

  function itemRow(item: CalendarItem, date: string) {
    const details = [item.start === date ? item.time : '', item.category, item.projectId ? projectNames.get(item.projectId) : ''].filter(Boolean).join(' · ')
    const element = <><span className="min-w-0 flex-1 wrap-anywhere font-medium">{item.title}</span><span className="text-xs text-muted-foreground">{details}</span></>
    const className = 'flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2.5 text-left text-sm text-primary hover:bg-muted'
    return <li key={item.id}>{item.href.startsWith('/calendario?') ? <button type="button" className={className} onClick={() => openEvent(item.id)}>{element}</button> :
      <Link to={item.href} className={className}>{element}</Link>}</li>
  }

  return <section className="grid min-w-0 gap-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Vistas del calendario">
        {Object.entries(viewLabels).map(([value, label]) => <Button key={value} variant={view === value ? 'secondary' : 'ghost'} aria-pressed={view === value}
          onClick={() => { setView(value as CalendarView); setPeriod(day) }}>{label}</Button>)}
      </div>
      {!readOnly && <CreateButton onClick={() => setCreating(true)}>Nuevo evento</CreateButton>}
    </div>
    {!projectId && <Select className="sm:max-w-xs" aria-label="Filtrar calendario por proyecto" value={filterProject}
      onChange={(event) => setFilterProject(event.target.value)}>
      <option value="">Todos los proyectos</option>
      {writable.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
    </Select>}
    <div className="flex flex-wrap items-center gap-1">
      <Button size="icon" variant="outline" aria-label="Periodo anterior" onClick={() => resetTo(changePeriod(period, view, -1))}><ChevronLeft className="size-4" /></Button>
      <Button size="icon" variant="outline" aria-label="Periodo siguiente" onClick={() => resetTo(changePeriod(period, view, 1))}><ChevronRight className="size-4" /></Button>
      <Button variant="ghost" onClick={() => resetTo(today)}>Hoy</Button>
      <h2 className="min-w-0 text-base font-semibold capitalize sm:ml-2">{periodName}</h2>
    </div>
    {view !== 'agenda' && <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="grid grid-cols-7 border-b border-border bg-muted text-center text-xs font-medium text-muted-foreground">
        {weekdays.map((name) => <div className="py-2" key={name}>{name}</div>)}
      </div>
      <div className="grid grid-cols-7" role="group" aria-label="Días del calendario">
        {dates.map((date) => {
          const entries = itemsForDay(items, date)
          return <button key={date} type="button" aria-pressed={day === date}
            aria-label={dayLabel(date, fullDay) + (entries.length ? ', ' + entries.length + ' elementos' : '')}
            className={cn('grid min-h-11 min-w-0 content-start gap-1 border-r border-b border-border px-1 py-1.5 text-center text-xs hover:bg-muted sm:min-h-16 sm:px-2 sm:text-left',
              day === date && 'bg-primary/10 text-primary', date === today && 'font-bold', view === 'month' && date.slice(0, 7) !== period.slice(0, 7) && 'text-muted-foreground')}
            onClick={() => setDay(date)}>
            <span>{Number(date.slice(8))}</span>
            {entries.length > 0 && <>
              <span className="text-primary sm:hidden" aria-hidden="true">{entries.length}</span>
              <span className="hidden truncate text-muted-foreground sm:block" aria-hidden="true">{entries[0]?.title}</span>
              {entries.length > 1 && <span className="hidden text-muted-foreground sm:block" aria-hidden="true">+{entries.length - 1}</span>}
            </>}
          </button>
        })}
      </div>
    </div>}
    {view === 'month' && <h3 className="font-semibold capitalize">{dayLabel(day, fullDay)}</h3>}
    {shown.length ? <div className="grid gap-3">{shown.map((entry) => <section key={entry.date}>
      {view !== 'month' && <h3 className="mb-1 text-sm font-semibold capitalize">{dayLabel(entry.date, fullDay)}</h3>}
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">{entry.items.map((item) => itemRow(item, entry.date))}</ul>
    </section>)}</div> : <Empty title="No hay actividades para estas fechas" />}
    {(creating || selected) && <EventDialog key={selected?.id ?? 'create'} event={selected} initialDate={day}
      project={scopedProject} projects={writable} fixed={Boolean(projectId)} readOnly={selectedReadOnly}
      onClose={() => { setCreating(false); const next = new URLSearchParams(params); next.delete('nuevo'); next.delete('evento'); setParams(next, { replace: true }) }} onSave={async (values) => {
        await change.run(() => saveEvent(values, selected?.id), ['events'])
        const date = values.all_day_date ?? (values.starts_at ? bogotaInput(values.starts_at).slice(0, 10) : day)
        resetTo(date)
      }}
      onTrash={() => {
        if (selected && window.confirm('¿Enviar este evento a la papelera?')) {
          void change.run(() => trashItem('events', selected.id), ['events']).then(() => openEvent()).catch(() => undefined)
        }
      }} />}
    {params.has('evento') && !selected && <Empty title="El evento ya no está disponible" />}
  </section>
}

function EventDialog({ event, project, projects, initialDate, fixed, readOnly, onClose, onSave, onTrash }: {
  event: CalendarEvent | undefined; project: string; projects: Project[]; initialDate: string; fixed: boolean; readOnly: boolean;
  onClose: () => void; onSave: (value: TablesInsert<'events'>) => Promise<void>; onTrash: () => void;
}) {
  const [allDay, setAllDay] = useState(!event?.starts_at)
  const initialStart = event?.starts_at ? bogotaInput(event.starts_at) : (event?.all_day_date ?? initialDate) + 'T09:00'
  const [start, setStart] = useState(event?.all_day_date ?? initialStart.slice(0, allDay ? 10 : undefined))
  const [end, setEnd] = useState(event?.all_day_end_date ?? (event?.ends_at ? bogotaInput(event.ends_at) : ''))
  const projectId = event?.project_id ?? project
  return <FormDialog title={event ? 'Detalle del evento' : 'Nuevo evento'} onClose={onClose} readOnly={readOnly}
    actions={event && <Button variant="ghost" type="button" onClick={onTrash}><Trash2 className="size-4 text-destructive" />Enviar a la papelera</Button>}
    onSave={async (form) => {
      const data = new FormData(form)
      if (!start || (end && end < start)) throw new Error('Revisa las fechas de inicio y fin.')
      await onSave({
        title: requiredText(data, 'title', 'Escribe un título.'), event_type: formText(data, 'type'),
        project_id: fixed ? project || null : formText(data, 'project') || null,
        starts_at: allDay ? null : bogotaTimestamp(start), ends_at: allDay || !end ? null : bogotaTimestamp(end),
        all_day_date: allDay ? start : null, all_day_end_date: allDay ? end || null : null,
        description: formText(data, 'description') || null,
      })
    }}>
    {readOnly && event && <Badge>{labelFor(eventTypes, event.event_type)}</Badge>}
    <Field label="Título"><Input name="title" maxLength={500} required defaultValue={event?.title} /></Field>
    <Field label="Tipo"><Select name="type" defaultValue={event?.event_type ?? 'manual'}><Options labels={eventTypes} /></Select></Field>
    {!fixed && <Field label="Proyecto"><Select name="project" defaultValue={projectId}><option value="">Sin proyecto</option>
      {projectId && !projects.some((item) => item.id === projectId) && <option value={projectId}>Proyecto archivado</option>}
      {projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
    </Select></Field>}
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={allDay} onChange={(change) => {
        const next = change.target.checked
        setAllDay(next)
        setStart(start ? next ? start.slice(0, 10) : start + 'T09:00' : '')
        setEnd(end ? next ? end.slice(0, 10) : end + 'T17:00' : '')
      }} />Todo el día
    </label>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Inicio"><Input type={allDay ? 'date' : 'datetime-local'} required value={start} onChange={(event) => setStart(event.target.value)} /></Field>
      <Field label="Fin"><Input type={allDay ? 'date' : 'datetime-local'} min={start} value={end} onChange={(event) => setEnd(event.target.value)} /></Field>
    </div>
    {!allDay && <p className="text-xs text-muted-foreground">Hora de Bogotá</p>}
    <Field label="Descripción"><TextArea name="description" maxLength={2000} defaultValue={event?.description ?? ''} /></Field>
  </FormDialog>
}
