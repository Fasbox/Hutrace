import { z } from 'zod'
import type { Tables } from '@/types/database.generated'

export type Client = Tables<'clients'>
export type Project = Tables<'projects'>
export type Task = Tables<'tasks'>
export type ChecklistItem = Tables<'checklist_items'>
export type Tag = Tables<'tags'>

export const taskStatus = {
  pending: 'Pendiente',
  in_progress: 'En progreso',
  in_review: 'En revisión',
  blocked: 'Bloqueada',
  completed: 'Completada',
  cancelled: 'Cancelada',
}

export const projectStatus = {
  planned: 'Planificado',
  active: 'Activo',
  paused: 'Pausado',
  completed: 'Completado',
  cancelled: 'Cancelado',
}

export const priority = { low: 'Baja', medium: 'Media', high: 'Alta', urgent: 'Urgente' }
export const clientStatus = { active: 'Activo', inactive: 'Inactivo' }
const optionalText = z.string().trim().max(2000).transform((value) => value || null)
const optionalDate = z.union([z.iso.date(), z.literal('')]).transform((date) => date || null)
const optionalUuid = z.union([z.uuid(), z.literal('')]).transform((id) => id || null)

export const clientForm = z.object({
  name: z.string().trim().min(1, 'Escribe el nombre del cliente.').max(200),
  contact_name: optionalText,
  email: z.union([z.email('Escribe un correo válido.'), z.literal('')]).transform((value) => value || null),
  phone: optionalText,
  website: z.union([z.url({ protocol: /^https?$/ }), z.literal('')]).transform((value) => value || null),
  notes: optionalText,
  status: z.enum(['active', 'inactive']),
})

export const projectForm = z.object({
  name: z.string().trim().min(1, 'Escribe el nombre del proyecto.').max(200),
  client_id: optionalUuid,
  description: optionalText,
  objectives: optionalText,
  scope: optionalText,
  deliverables: optionalText,
  start_date: optionalDate,
  estimated_end_date: optionalDate,
  color: z.string().regex(/^#[\da-f]{6}$/i),
  icon: z.string().trim().max(12).transform((value) => value || null),
  status: z.enum(['planned', 'active', 'paused', 'completed', 'cancelled']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
}).refine((value) => !value.start_date || !value.estimated_end_date || value.estimated_end_date >= value.start_date, {
  message: 'La fecha de entrega debe ser posterior o igual al inicio.',
})

export const taskForm = z.object({
  title: z.string().trim().min(1, 'Escribe el título de la tarea.').max(500),
  project_id: z.uuid('Selecciona un proyecto.'),
  status: z.enum(['pending', 'in_progress', 'in_review', 'blocked', 'completed', 'cancelled']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  start_date: optionalDate,
  due_date: optionalDate,
  plain_text: z.string().trim().max(20000),
  recurrence_unit: z.enum(['', 'day', 'week', 'month']).default('').transform((unit) => unit || null),
  recurrence_every: z.union([z.literal(''), z.coerce.number().int('Usa un número entero de repeticiones.').min(1, 'Repite al menos cada 1.').max(365, 'Repite como máximo cada 365.')]).default('').transform((every) => every === '' ? null : every),
}).refine((value) => !value.start_date || !value.due_date || value.due_date >= value.start_date, {
  message: 'El vencimiento debe ser posterior o igual al inicio.',
}).refine((value) => !value.recurrence_unit || Boolean(value.due_date), {
  message: 'Para repetir una tarea necesitas un vencimiento.',
}).transform((value) => value.recurrence_unit ? { ...value, recurrence_every: value.recurrence_every ?? 1 } : { ...value, recurrence_every: null })

export const recurrenceUnits = { '': 'No se repite', day: 'Cada día(s)', week: 'Cada semana(s)', month: 'Cada mes(es)' }

export function readForm<T>(schema: z.ZodType<T>, form: HTMLFormElement): T {
  const result = schema.safeParse(Object.fromEntries(new FormData(form)))
  if (!result.success) throw new Error(result.error.issues[0]?.message ?? 'Revisa los campos del formulario.')
  return result.data
}

export function progressByProject(tasks: Task[]) {
  const progress = new Map<string, { total: number; done: number }>()
  for (const task of tasks) {
    if (task.deleted_at || task.parent_id || task.status === 'cancelled') continue
    const counts = progress.get(task.project_id) ?? { total: 0, done: 0 }
    counts.total += 1
    if (task.status === 'completed') counts.done += 1
    progress.set(task.project_id, counts)
  }
  return progress
}

export const todayInBogota = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date())

export function isOverdue(task: Task, today = todayInBogota()) {
  return Boolean(task.due_date && task.due_date < today && !['completed', 'cancelled'].includes(task.status))
}

export function labelFor(labels: Record<string, string>, value: string) {
  return labels[value] ?? value
}

export function normalizeSearch(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es').trim()
}
