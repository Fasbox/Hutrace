import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { getSupabaseClient } from '@/lib/supabase/client'
import type { Json } from '@/types/database.generated'
import type { clientForm, projectForm, taskForm, Project, Task } from './model'

function db() {
  return getSupabaseClient()
}

function guard(error: { code: string } | null) {
  if (!error) return
  if (error.code === '23505') throw new Error('Ya existe un registro con esos datos.')
  if (error.code === '42501') throw new Error('No tienes permiso para realizar este cambio.')
  throw new Error('No se pudo guardar o consultar la información. Inténtalo de nuevo.')
}

export async function allRows<T>(load: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { code: string } | null }>) {
  const rows: T[] = []
  const size = 500
  for (let from = 0; ; from += size) {
    const { data, error } = await load(from, from + size - 1)
    guard(error)
    rows.push(...(data ?? []))
    if (!data || data.length < size) return rows
  }
}

export const clientsQuery = queryOptions({
  queryKey: ['clients'],
  queryFn: ({ signal }) => allRows((from, to) => db().from('clients').select().is('deleted_at', null).order('name').order('id').range(from, to).abortSignal(signal)),
})

export const projectsQuery = queryOptions({
  queryKey: ['projects'],
  queryFn: ({ signal }) => allRows((from, to) => db().from('projects').select().order('updated_at', { ascending: false }).order('id').range(from, to).abortSignal(signal)),
})

export const tasksQuery = queryOptions({
  queryKey: ['tasks'],
  queryFn: ({ signal }) => allRows((from, to) => db().from('tasks').select().is('deleted_at', null).order('position').order('created_at').order('id').range(from, to).abortSignal(signal)),
})

export const tagsQuery = queryOptions({
  queryKey: ['tags'],
  queryFn: ({ signal }) => allRows((from, to) => db().from('tags').select().order('name').order('id').range(from, to).abortSignal(signal)),
})

export const taskLinksQuery = queryOptions({
  queryKey: ['task-tags'],
  queryFn: ({ signal }) => allRows((from, to) => db().from('task_tags').select('task_id,tag_id').order('task_id').order('tag_id').range(from, to).abortSignal(signal)),
})

export const projectLinksQuery = queryOptions({
  queryKey: ['project-tags'],
  queryFn: ({ signal }) => allRows((from, to) => db().from('project_tags').select('project_id,tag_id').order('project_id').order('tag_id').range(from, to).abortSignal(signal)),
})

export function checklistQuery(task: string) {
  return queryOptions({
    queryKey: ['checklist', task],
    queryFn: ({ signal }) => allRows((from, to) => db().from('checklist_items').select().eq('task_id', task).is('deleted_at', null).order('position').order('id').range(from, to).abortSignal(signal)),
  })
}

export async function saveClient(input: z.output<typeof clientForm>, id?: string, archived = false) {
  const { error } = id
    ? await db().from('clients').update({ ...input, status: archived ? 'archived' : input.status }).eq('id', id).select('id').single()
    : await db().from('clients').insert(input)
  guard(error)
}

export async function archiveClient(id: string, archived: boolean) {
  const { error } = await db().from('clients').update({
    archived_at: archived ? new Date().toISOString() : null,
    status: archived ? 'archived' : 'active',
  }).eq('id', id).select('id').single()
  guard(error)
}

export async function saveProject(input: z.output<typeof projectForm>, project?: Project) {
  const payload = { ...input, completed_at: input.status === 'completed' ? project?.completed_at ?? new Date().toISOString() : null }
  const { data, error } = project
    ? await db().from('projects').update(payload).eq('id', project.id).select('id').single()
    : await db().from('projects').insert(payload).select('id').single()
  guard(error)
  return data?.id
}

export async function updateProject(id: string, values: { archived_at?: string | null; deleted_at?: string | null; is_favorite?: boolean }) {
  const { error } = await db().from('projects').update(values).eq('id', id).select('id').single()
  guard(error)
}

export async function saveTask(input: z.output<typeof taskForm>, current?: Task, parent?: Task) {
  const text = input.plain_text
  const description = current?.plain_text === text ? current.description : text.split('\n').map((line) => ({
    type: 'paragraph',
    content: [{ type: 'text', text: line, styles: {} }],
  }))
  const payload = { ...input, description, completed_at: input.status === 'completed' ? current?.completed_at ?? new Date().toISOString() : null }

  if (current) {
    // La repetición y el vencimiento se guardan antes que el estado: al completar la tarea ya debe constar que se repite.
    const { error: scheduleError } = await db().from('tasks').update({
      start_date: input.start_date, due_date: input.due_date, recurrence_unit: input.recurrence_unit, recurrence_every: input.recurrence_every,
    }).eq('id', current.id)
    guard(scheduleError)
    await placeTask(current.id, input.status, null, input.project_id, {
      title: payload.title, description: payload.description, plain_text: text,
      priority: payload.priority, start_date: payload.start_date, due_date: payload.due_date,
    })
    return current.id
  }
  const { data, error } = await db().from('tasks').insert({
    ...payload, parent_id: parent?.id ?? null, position: Date.now(),
  }).select('id').single()
  guard(error)
  return data?.id
}

export async function placeTask(task: string, status: string, anchor?: string | null, project?: string, details?: Json) {
  const { error } = await db().rpc('place_task', {
    task_key: task, next_status: status,
    ...(anchor ? { anchor_key: anchor } : {}),
    ...(project ? { project_key: project } : {}),
    ...(details ? { details } : {}),
  })
  guard(error)
}

export async function duplicateTask(task: string) {
  const { data, error } = await db().rpc('duplicate_task', { task_key: task })
  guard(error)
  return data
}

export async function trashTask(task: string) {
  const { error } = await db().rpc('trash_task', { task_key: task })
  guard(error)
}

export async function addChecklistItem(task: string, name: string) {
  const title = z.string().trim().min(1, 'Escribe un elemento.').max(500).parse(name)
  const { error } = await db().from('checklist_items').insert({ task_id: task, title, position: Date.now() })
  guard(error)
}

export async function updateChecklistItem(id: string, input: { is_completed?: boolean; deleted_at?: string }) {
  const { error } = await db().from('checklist_items').update(input).eq('id', id).select('id').single()
  guard(error)
}

export async function createTag(name: string) {
  const title = z.string().trim().min(1, 'Escribe una etiqueta.').max(80).parse(name)
  const { data, error } = await db().from('tags').insert({ name: title }).select('id').single()
  guard(error)
  return data?.id
}

export async function setTag(kind: 'task' | 'project', id: string, tag: string, checked: boolean) {
  const query = db()
  if (kind === 'task') {
    const { error } = checked
      ? await query.from('task_tags').insert({ task_id: id, tag_id: tag })
      : await query.from('task_tags').delete().eq('task_id', id).eq('tag_id', tag)
    guard(error)
  } else {
    const { error } = checked
      ? await query.from('project_tags').insert({ project_id: id, tag_id: tag })
      : await query.from('project_tags').delete().eq('project_id', id).eq('tag_id', tag)
    guard(error)
  }
}
