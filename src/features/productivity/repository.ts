import { queryOptions } from '@tanstack/react-query'
import { allRows } from '@/features/workspace/repository'
import { getSupabaseClient } from '@/lib/supabase/client'
import type { Database, Tables, TablesInsert } from '@/types/database.generated'

const db = getSupabaseClient
export type CalendarEvent = Tables<'events'>
export type Resource = Tables<'resources'>
export type SearchResult = Database['public']['Functions']['search_workspace']['Returns'][number]
const journalColumns = 'id,project_id,entry_type,title,occurred_at,is_system,plain_text,task_id,document_id,attachment_id,converted_task_id'
export type JournalEntry = Pick<Tables<'journal_entries'>, 'id' | 'project_id' | 'entry_type' | 'title' | 'occurred_at' | 'is_system' | 'plain_text' | 'task_id' | 'document_id' | 'attachment_id' | 'converted_task_id'>

export function journalQuery(project: string) {
  return queryOptions({
    queryKey: ['journal', project],
    queryFn: ({ signal }) => allRows((from, to) => db().from('journal_entries').select(journalColumns)
      .eq('project_id', project).is('deleted_at', null).order('occurred_at', { ascending: false }).order('id').range(from, to).abortSignal(signal)),
  })
}

export const commitmentsQuery = queryOptions({
  queryKey: ['journal', 'commitments'],
  queryFn: ({ signal }) => allRows((from, to) => db().from('journal_entries').select('id,project_id,title,occurred_at,converted_task_id')
    .eq('entry_type', 'commitment').is('deleted_at', null).order('occurred_at').order('id').range(from, to).abortSignal(signal)),
})

export function resourcesQuery(project: string) {
  return queryOptions({
    queryKey: ['resources', project],
    queryFn: ({ signal }) => allRows((from, to) => db().from('resources').select().eq('project_id', project)
      .is('deleted_at', null).order('name').order('id').range(from, to).abortSignal(signal)),
  })
}

export const eventsQuery = queryOptions({
  queryKey: ['events'],
  queryFn: ({ signal }) => allRows((from, to) => db().from('events').select().is('deleted_at', null).order('id').range(from, to).abortSignal(signal)),
})

export function activityQuery(project?: string) {
  return queryOptions({
    queryKey: ['activity', project ?? 'all'],
    queryFn: async ({ signal }) => {
      const base = db().from('activity_logs').select('id,project_id,action,entity_type,entity_id,created_at')
        .order('created_at', { ascending: false }).order('id').limit(24)
      const { data, error } = await (project ? base.eq('project_id', project) : base).abortSignal(signal)
      if (error) throw new Error('No pudimos consultar la actividad.')
      return data
    },
  })
}

export function searchQuery(term: string, archived = false, kind?: string) {
  return queryOptions({
    queryKey: ['workspace-search', term, archived, kind],
    enabled: term.length >= 2,
    queryFn: async ({ signal }) => {
      const { data, error } = await db().rpc('search_workspace', {
        phrase: term, include_archived: archived, ...(kind ? { kind_filter: kind } : {}),
      }).abortSignal(signal)
      if (error) throw new Error('No pudimos completar la búsqueda.')
      return data
    },
  })
}

export async function saveJournal(values: TablesInsert<'journal_entries'>, id?: string) {
  const { project_id: projectId, ...fields } = values
  const query = db().from('journal_entries')
  const { error } = await (id ? query.update(fields).eq('id', id) : query.insert({ ...fields, project_id: projectId })).select('id').single()
  if (error) throw new Error('No pudimos guardar la entrada.')
}

export async function saveResource(values: TablesInsert<'resources'>, id?: string) {
  const query = db().from('resources')
  const { error } = await (id ? query.update(values).eq('id', id) : query.insert(values)).select('id').single()
  if (error) throw new Error('No pudimos guardar el recurso.')
}

export async function saveEvent(values: TablesInsert<'events'>, id?: string) {
  const query = db().from('events')
  const { error } = await (id ? query.update(values).eq('id', id) : query.insert(values)).select('id').single()
  if (error) throw new Error('No pudimos guardar el evento.')
}

export async function trashItem(table: 'journal_entries' | 'resources' | 'events', id: string) {
  const { error } = await db().from(table).update({ deleted_at: new Date().toISOString() }).eq('id', id).select('id').single()
  if (error) throw new Error('No pudimos enviar el elemento a la papelera.')
}

export async function commitmentToTask(id: string) {
  const { data, error } = await db().rpc('commitment_to_task', { entry_key: id })
  if (error || !data) throw new Error('No pudimos crear la tarea del compromiso.')
  return data
}
