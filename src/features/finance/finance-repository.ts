import { queryOptions } from '@tanstack/react-query'
import { allRows } from '@/features/workspace/repository'
import { getSupabaseClient } from '@/lib/supabase/client'
import type { TablesInsert, TablesUpdate } from '@/types/database.generated'

const db = getSupabaseClient

export const financeEntriesQuery = queryOptions({
  queryKey: ['finance', 'entries'],
  queryFn: ({ signal }) => allRows((from, to) => db().from('finance_entries').select().is('deleted_at', null)
    .order('occurred_on', { ascending: false }).order('id').range(from, to).abortSignal(signal)),
})

export const projectRatesQuery = queryOptions({
  queryKey: ['finance', 'rates'],
  queryFn: ({ signal }) => allRows((from, to) => db().from('project_rates').select().order('project_id').range(from, to).abortSignal(signal)),
})

function failure(error: { code?: string } | null, fallback: string) {
  if (error?.code === '23503') return new Error('El proyecto ya no está disponible para registrar dinero.')
  if (error?.code === '23514') return new Error('Revisa el importe y la moneda (tres letras mayúsculas, por ejemplo COP).')
  return new Error(fallback)
}

export async function saveFinanceEntry(values: TablesInsert<'finance_entries'>, id?: string) {
  const query = db().from('finance_entries')
  const update: TablesUpdate<'finance_entries'> = values
  const { error } = await (id ? query.update(update).eq('id', id) : query.insert(values)).select('id').single()
  if (error) throw failure(error, 'No pudimos guardar el movimiento.')
}

export async function trashFinanceEntry(id: string) {
  const { error } = await db().from('finance_entries').update({ deleted_at: new Date().toISOString() }).eq('id', id).select('id').single()
  if (error) throw failure(error, 'No pudimos enviar el movimiento a la papelera.')
}

export async function saveRate(project: string, hourlyMinor: number, currency: string, exists: boolean) {
  const query = db().from('project_rates')
  const { error } = await (exists
    ? query.update({ hourly_rate_minor: hourlyMinor, currency }).eq('project_id', project)
    : query.insert({ project_id: project, hourly_rate_minor: hourlyMinor, currency })).select('project_id').single()
  if (error) throw failure(error, 'No pudimos guardar la tarifa.')
}
