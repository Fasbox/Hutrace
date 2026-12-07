import { calendarItems } from '@/features/productivity/calendar-model'
import { dateShift } from '@/features/productivity/format'
import type { CalendarEvent } from '@/features/productivity/repository'
import { entrySeconds, formatDuration, type TimeEntry } from '@/features/time/time-model'
import type { FinanceEntry } from '@/features/finance/finance-model'
import { isOverdue, type Project, type Task } from '@/features/workspace/model'

export type Alert = { id: string; level: 'urgent' | 'info'; title: string; detail: string; href: string }

export const runningTimerLimit = 8 * 3600
export const stalePendingDays = 30

type Input = { today: string; now: number; projects: Project[]; tasks: Task[]; events: CalendarEvent[]; time: TimeEntry[]; finance: FinanceEntry[] }

const plural = (count: number, one: string, many: string) => count + ' ' + (count === 1 ? one : many)

/** Avisos calculados en el navegador a partir de datos que el propietario ya puede leer. No se envían ni se guardan. */
export function buildAlerts({ today, now, projects, tasks, events, time, finance }: Input): Alert[] {
  const active = new Set(projects.filter((project) => !project.deleted_at && !project.archived_at && !['completed', 'cancelled'].includes(project.status)).map((project) => project.id))
  const open = tasks.filter((task) => active.has(task.project_id) && !task.deleted_at)
  const alerts: Alert[] = []

  const overdue = open.filter((task) => isOverdue(task, today))
  if (overdue.length) alerts.push({ id: 'overdue', level: 'urgent', title: plural(overdue.length, 'tarea vencida', 'tareas vencidas'), detail: overdue.slice(0, 3).map((task) => task.title).join(' · '), href: '/tareas' })

  const dueToday = open.filter((task) => task.due_date === today && !['completed', 'cancelled'].includes(task.status))
  if (dueToday.length) alerts.push({ id: 'today', level: 'info', title: plural(dueToday.length, 'tarea vence hoy', 'tareas vencen hoy'), detail: dueToday.slice(0, 3).map((task) => task.title).join(' · '), href: '/tareas' })

  const tomorrow = dateShift(today, 1)
  for (const item of calendarItems([], [], events).filter((entry) => entry.start <= tomorrow && entry.end >= today).slice(0, 5)) {
    alerts.push({ id: 'event-' + item.id, level: item.start === today ? 'urgent' : 'info', title: item.title, detail: (item.start === today ? 'Hoy' : 'Mañana') + (item.time ? ' · ' + item.time : ''), href: item.href })
  }

  const running = time.find((entry) => !entry.ended_at && !entry.deleted_at)
  if (running && entrySeconds(running, now) > runningTimerLimit) {
    alerts.push({ id: 'timer', level: 'urgent', title: 'Temporizador activo hace ' + formatDuration(entrySeconds(running, now)) + ' h', detail: 'Detenlo si lo olvidaste: una entrada no puede superar 24 horas.', href: '/tiempo' })
  }

  const limit = dateShift(today, -stalePendingDays)
  const stale = finance.filter((entry) => entry.kind === 'income' && entry.status === 'pending' && !entry.deleted_at && entry.occurred_on < limit && active.has(entry.project_id))
  if (stale.length) alerts.push({ id: 'stale-income', level: 'info', title: plural(stale.length, 'cobro pendiente', 'cobros pendientes') + ' hace más de ' + stalePendingDays + ' días', detail: stale.slice(0, 3).map((entry) => entry.description || 'Sin descripción').join(' · '), href: '/finanzas' })

  return alerts
}
