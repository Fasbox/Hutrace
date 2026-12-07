import type { Project, Task } from '@/features/workspace/model'
import { bogotaDay, bogotaInput, dateShift, eventTypes } from './format'
import type { CalendarEvent } from './repository'

export type CalendarView = 'month' | 'week' | 'agenda'
export type CalendarItem = {
  id: string
  start: string
  end: string
  time: string
  title: string
  category: string
  projectId: string | null
  href: string
}

export function calendarItems(tasks: Task[], projects: Project[], events: CalendarEvent[]): CalendarItem[] {
  const items: CalendarItem[] = []
  for (const task of tasks) {
    if (!task.due_date || task.status === 'cancelled') continue
    items.push({
      id: 'task:' + task.id, start: task.due_date, end: task.due_date, time: '',
      title: task.title, category: task.status === 'completed' ? 'Tarea completada' : 'Vencimiento', projectId: task.project_id,
      href: '/proyectos/' + task.project_id + '?panel=tareas&tarea=' + task.id,
    })
  }
  for (const project of projects) {
    const dates = [
      { date: project.start_date, label: 'Inicio de proyecto' },
      { date: project.estimated_end_date, label: 'Entrega de proyecto' },
    ]
    for (const { date, label } of dates) {
      if (date) items.push({ id: project.id + ':' + label, start: date, end: date, time: '', title: project.name, category: label, projectId: project.id, href: '/proyectos/' + project.id })
    }
  }
  for (const event of events) {
    const start = event.all_day_date ?? (event.starts_at ? bogotaDay(event.starts_at) : undefined)
    if (!start) continue
    const end = event.all_day_end_date ?? (event.ends_at ? bogotaDay(event.ends_at) : start)
    items.push({
      id: event.id, start, end, time: event.starts_at ? bogotaInput(event.starts_at).slice(11) : '',
      title: event.title, category: eventTypes[event.event_type as keyof typeof eventTypes] ?? 'Evento', projectId: event.project_id,
      href: '/calendario?evento=' + event.id,
    })
  }
  return items.sort((a, b) => a.start.localeCompare(b.start) || a.time.localeCompare(b.time) || a.title.localeCompare(b.title, 'es'))
}

function monday(day: string) {
  const weekday = new Date(day + 'T12:00:00Z').getUTCDay()
  return dateShift(day, -((weekday + 6) % 7))
}

export function periodDays(day: string, view: CalendarView) {
  const start = view === 'month' ? monday(day.slice(0, 7) + '-01') : view === 'week' ? monday(day) : day
  const length = view === 'month' ? 42 : view === 'week' ? 7 : 14
  return Array.from({ length }, (_, index) => dateShift(start, index))
}

export function changePeriod(day: string, view: CalendarView, direction: number) {
  if (view !== 'month') return dateShift(day, (view === 'week' ? 7 : 14) * direction)
  const month = new Date(day.slice(0, 7) + '-01T12:00:00Z')
  month.setUTCMonth(month.getUTCMonth() + direction)
  return month.toISOString().slice(0, 10)
}

export function itemsForDay(items: CalendarItem[], day: string) {
  return items.filter((item) => item.start <= day && item.end >= day)
}
