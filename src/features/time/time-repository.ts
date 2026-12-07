import { queryOptions } from '@tanstack/react-query'
import { allRows } from '@/features/workspace/repository'
import { getSupabaseClient } from '@/lib/supabase/client'
import type { TablesInsert, TablesUpdate } from '@/types/database.generated'

const db = getSupabaseClient

export const timeEntriesQuery = queryOptions({
  queryKey: ['time-entries'],
  queryFn: ({ signal }) => allRows((from, to) => db().from('time_entries').select().is('deleted_at', null)
    .order('started_at', { ascending: false }).order('id').range(from, to).abortSignal(signal)),
})

function failure(error: { code?: string } | null, fallback: string) {
  if (error?.code === '23503') return new Error('El proyecto o la tarea ya no están disponibles.')
  if (error?.code === '23514') return new Error('Revisa las horas: el fin debe ser posterior al inicio y la entrada no puede superar 24 horas.')
  if (error?.code === '23505') return new Error('Ya hay un temporizador en curso.')
  return new Error(fallback)
}

export async function startTimer(project: string, task: string | null, note: string) {
  const { error } = await db().rpc('start_timer', { project_key: project, ...(task ? { task_key: task } : {}), note })
  if (error) throw failure(error, 'No pudimos iniciar el temporizador.')
}

export async function stopTimer() {
  const { error } = await db().rpc('stop_timer')
  if (error) throw failure(error, 'No pudimos detener el temporizador.')
}

export async function saveTimeEntry(values: TablesInsert<'time_entries'>, id?: string) {
  const query = db().from('time_entries')
  const update: TablesUpdate<'time_entries'> = values
  const { error } = await (id ? query.update(update).eq('id', id) : query.insert(values)).select('id').single()
  if (error) throw failure(error, 'No pudimos guardar la entrada de tiempo.')
}

export async function trashTimeEntry(id: string) {
  const { error } = await db().from('time_entries').update({ deleted_at: new Date().toISOString() }).eq('id', id).select('id').single()
  if (error) throw failure(error, 'No pudimos enviar la entrada a la papelera.')
}
