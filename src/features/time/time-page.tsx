import { Pencil, Play, Square, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { bogotaInput, bogotaTimestamp, dayLabel, fullDay, formText } from '@/features/productivity/format'
import { Badge, CreateButton, Empty, Field, FormDialog, Input, LoadFailure, PageHeader, Select } from '@/features/workspace/components'
import type { Project, Task } from '@/features/workspace/model'
import { projectsQuery, tasksQuery } from '@/features/workspace/repository'
import { useChange } from '@/features/workspace/use-change'
import { entrySeconds, formatDuration, groupByDay, totalsBy, type TimeEntry } from './time-model'
import { saveTimeEntry, startTimer, stopTimer, timeEntriesQuery, trashTimeEntry } from './time-repository'

const keys = ['time-entries']

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [active])
  return now
}

export default function TimePage() {
  return <><PageHeader title="Tiempo" detail="Registra cuánto dedicas a cada proyecto y tarea." /><TimeWorkspace /></>
}

export function TimeWorkspace({ projectId, readOnly = false }: { projectId?: string; readOnly?: boolean }) {
  const entries = useQuery(timeEntriesQuery)
  const projects = useQuery(projectsQuery)
  const tasks = useQuery(tasksQuery)
  const change = useChange()
  const [editing, setEditing] = useState<TimeEntry | 'new'>()
  const running = entries.data?.find((entry) => !entry.ended_at)
  const now = useNow(Boolean(running))

  if (entries.isPending || projects.isPending || tasks.isPending) return <RouteSkeleton />
  if (entries.isError || projects.isError || tasks.isError) return <LoadFailure retry={() => { void entries.refetch(); void projects.refetch(); void tasks.refetch() }} />

  const projectNames = new Map(projects.data.map((project) => [project.id, project.name]))
  const taskNames = new Map(tasks.data.map((task) => [task.id, task.title]))
  const writable = projects.data.filter((project) => !project.deleted_at && !project.archived_at)
  const scoped = (projectId ? entries.data.filter((entry) => entry.project_id === projectId) : entries.data)
  const days = groupByDay(scoped, now)
  const totalSeconds = totalsBy(scoped, 'project_id', now)
  const sum = [...totalSeconds.values()].reduce((acc, item) => ({ seconds: acc.seconds + item.seconds, billable: acc.billable + item.billable }), { seconds: 0, billable: 0 })
  const byTask = projectId ? [...totalsBy(scoped, 'task_id', now)].sort((a, b) => b[1].seconds - a[1].seconds) : []

  return <section className="grid gap-5">
    {!readOnly && <TimerCard running={running} now={now} projects={writable} tasks={tasks.data} fixedProject={projectId} names={{ projects: projectNames, tasks: taskNames }}
      busy={change.busy} onStart={(project, task, note) => change.act(() => startTimer(project, task, note), keys)} onStop={() => change.act(() => stopTimer(), keys)} />}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">Total registrado: <strong className="text-foreground">{formatDuration(sum.seconds)} h</strong> · Facturable: <strong className="text-foreground">{formatDuration(sum.billable)} h</strong></p>
      {!readOnly && writable.length > 0 && <CreateButton onClick={() => setEditing('new')}>Entrada manual</CreateButton>}
    </div>
    {projectId && byTask.length > 0 && <div className="rounded-lg border border-border bg-card p-4">
      <h2 className="mb-2 font-semibold">Por tarea</h2>
      <ul className="grid gap-1 text-sm">{byTask.map(([task, total]) => <li key={task ?? 'none'} className="flex justify-between gap-3"><span className="min-w-0 truncate">{task ? taskNames.get(task) ?? 'Tarea eliminada' : 'Sin tarea'}</span><span className="tabular-nums">{formatDuration(total.seconds)} h</span></li>)}</ul>
    </div>}
    {!projectId && totalSeconds.size > 1 && <div className="rounded-lg border border-border bg-card p-4">
      <h2 className="mb-2 font-semibold">Por proyecto</h2>
      <ul className="grid gap-1 text-sm">{[...totalSeconds].sort((a, b) => b[1].seconds - a[1].seconds).map(([project, total]) => <li key={project ?? 'none'} className="flex justify-between gap-3">
        <span className="min-w-0 truncate">{project ? <Link className="text-primary hover:underline" to={'/proyectos/' + project + '?panel=tiempo'}>{projectNames.get(project) ?? 'Proyecto'}</Link> : 'Sin proyecto'}</span>
        <span className="tabular-nums">{formatDuration(total.seconds)} h</span></li>)}</ul>
    </div>}
    {days.length ? days.map((group) => <div key={group.day}>
      <h2 className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-sm font-semibold capitalize"><span>{dayLabel(group.day, fullDay)}</span><span className="font-normal tabular-nums text-muted-foreground">{formatDuration(group.seconds)} h</span></h2>
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {group.items.map((entry) => <li key={entry.id} className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm">
          <div className="min-w-0 flex-1">
            <p className="wrap-anywhere font-medium">{entry.description || (entry.task_id ? taskNames.get(entry.task_id) : '') || 'Sin descripción'}</p>
            <p className="text-xs text-muted-foreground">{!projectId && (projectNames.get(entry.project_id) ?? 'Proyecto') + ' · '}{entry.task_id ? (taskNames.get(entry.task_id) ?? 'Tarea eliminada') + ' · ' : ''}{bogotaInput(entry.started_at).slice(11)}–{entry.ended_at ? bogotaInput(entry.ended_at).slice(11) : 'en curso'}</p>
          </div>
          {!entry.billable && <Badge>No facturable</Badge>}
          <span className="tabular-nums">{formatDuration(entrySeconds(entry, now), !entry.ended_at)}</span>
          {!readOnly && entry.ended_at && <>
            <Button size="icon" variant="ghost" aria-label={'Editar entrada ' + (entry.description || 'de tiempo')} onClick={() => setEditing(entry)}><Pencil className="size-4" /></Button>
            <Button size="icon" variant="ghost" aria-label={'Enviar a la papelera la entrada ' + (entry.description || 'de tiempo')} disabled={change.busy}
              onClick={() => { if (window.confirm('¿Enviar esta entrada de tiempo a la papelera?')) change.act(() => trashTimeEntry(entry.id), keys) }}><Trash2 className="size-4 text-destructive" /></Button>
          </>}
        </li>)}
      </ul>
    </div>) : <Empty title="Aún no hay tiempo registrado" detail="Inicia el temporizador o añade una entrada manual." />}
    {editing && <EntryDialog entry={editing === 'new' ? undefined : editing} projects={writable} tasks={tasks.data} fixedProject={projectId} onClose={() => setEditing(undefined)}
      onSave={async (values, id) => { await change.run(() => saveTimeEntry(values, id), keys) }} />}
  </section>
}

function TaskOptions({ tasks, project }: { tasks: Task[]; project: string }) {
  return <>{tasks.filter((task) => task.project_id === project && !task.deleted_at && !['completed', 'cancelled'].includes(task.status)).map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</>
}

function TimerCard({ running, now, projects, tasks, fixedProject, names, busy, onStart, onStop }: {
  running: TimeEntry | undefined; now: number; projects: Project[]; tasks: Task[]; fixedProject: string | undefined
  names: { projects: Map<string, string>; tasks: Map<string, string> }; busy: boolean
  onStart: (project: string, task: string | null, note: string) => void; onStop: () => void
}) {
  const [project, setProject] = useState(fixedProject ?? '')
  const [task, setTask] = useState('')
  const [note, setNote] = useState('')
  const selected = fixedProject ?? project
  if (running) {
    return <div className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/40 bg-card p-4" role="group" aria-label="Temporizador en curso">
      <div className="min-w-0 flex-1">
        <p className="text-2xl font-semibold tabular-nums" role="timer" aria-live="off">{formatDuration(entrySeconds(running, now), true)}</p>
        <p className="truncate text-sm text-muted-foreground">{names.projects.get(running.project_id) ?? 'Proyecto'}{running.task_id ? ' · ' + (names.tasks.get(running.task_id) ?? '') : ''}{running.description ? ' · ' + running.description : ''}</p>
      </div>
      <Button onClick={onStop} disabled={busy}><Square className="size-4" />Detener</Button>
    </div>
  }
  if (!projects.length) return <Empty title="Crea un proyecto activo para registrar tiempo" />
  return <form className="grid gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.5fr)_auto] sm:items-end" aria-label="Iniciar temporizador"
    onSubmit={(event) => { event.preventDefault(); if (selected) { onStart(selected, task || null, note.trim()); setNote('') } }}>
    {!fixedProject && <Field label="Proyecto"><Select value={project} required onChange={(event) => { setProject(event.target.value); setTask('') }}>
      <option value="">Elige un proyecto</option>{projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field>}
    <Field label="Tarea"><Select value={task} onChange={(event) => setTask(event.target.value)} disabled={!selected}><option value="">Sin tarea</option>{selected && <TaskOptions tasks={tasks} project={selected} />}</Select></Field>
    <Field label="En qué trabajas"><Input value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} placeholder="Opcional" /></Field>
    <Button type="submit" disabled={busy || !selected}><Play className="size-4" />Iniciar</Button>
  </form>
}

function EntryDialog({ entry, projects, tasks, fixedProject, onClose, onSave }: {
  entry: TimeEntry | undefined; projects: Project[]; tasks: Task[]; fixedProject: string | undefined; onClose: () => void
  onSave: (values: { project_id: string; task_id: string | null; description: string; started_at: string; ended_at: string; billable: boolean }, id?: string) => Promise<void>
}) {
  const [project, setProject] = useState(entry?.project_id ?? fixedProject ?? projects[0]?.id ?? '')
  const [initial] = useState(() => new Date())
  return <FormDialog title={entry ? 'Editar entrada' : 'Entrada manual'} onClose={onClose} onSave={async (form) => {
    const data = new FormData(form)
    await onSave({
      project_id: project, task_id: formText(data, 'task') || null, description: formText(data, 'description'),
      started_at: bogotaTimestamp(formText(data, 'start')), ended_at: bogotaTimestamp(formText(data, 'end')), billable: data.get('billable') === 'on',
    }, entry?.id)
  }}>
    {!fixedProject && <Field label="Proyecto"><Select value={project} onChange={(event) => setProject(event.target.value)} required>
      {projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field>}
    <Field label="Tarea"><Select name="task" key={project} defaultValue={entry?.project_id === project ? entry.task_id ?? '' : ''}><option value="">Sin tarea</option><TaskOptions tasks={tasks} project={project} /></Select></Field>
    <Field label="Descripción"><Input name="description" maxLength={500} defaultValue={entry?.description} /></Field>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Inicio"><Input name="start" type="datetime-local" required defaultValue={bogotaInput(entry?.started_at ?? new Date(initial.getTime() - 3600_000))} /></Field>
      <Field label="Fin"><Input name="end" type="datetime-local" required defaultValue={bogotaInput(entry?.ended_at ?? initial)} /></Field>
    </div>
    <label className="flex items-center gap-2 text-sm"><input name="billable" type="checkbox" defaultChecked={entry?.billable ?? true} className="size-4" />Facturable</label>
  </FormDialog>
}
