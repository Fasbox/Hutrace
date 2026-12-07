import { queryOptions } from '@tanstack/react-query'
import { setDocumentTrash } from '@/features/documents/documents-repository'
import { changeFile } from '@/features/files/files-repository'
import { fileStorage } from '@/lib/storage/provider'
import { getSupabaseClient } from '@/lib/supabase/client'

const db = getSupabaseClient
const limit = 200

export type TrashKind = 'client' | 'project' | 'task' | 'document' | 'file' | 'journal' | 'resource' | 'event' | 'time' | 'finance'
export type TrashItem = { kind: TrashKind; id: string; title: string; deletedAt: string; projectId: string | null; detail: string }

export const trashLabels: Record<TrashKind, string> = {
  client: 'Clientes', project: 'Proyectos', task: 'Tareas', document: 'Documentos y notas',
  file: 'Archivos', journal: 'Bitácora', resource: 'Recursos', event: 'Eventos', time: 'Tiempo', finance: 'Finanzas',
}
export const trashKinds = Object.keys(trashLabels) as TrashKind[]

function rows<T extends { deleted_at: string | null }>(result: { data: T[] | null; error: unknown }) {
  if (result.error) throw new Error('No pudimos consultar la papelera.')
  return (result.data ?? []).filter((row): row is T & { deleted_at: string } => row.deleted_at !== null)
}

export const trashQuery = queryOptions({
  queryKey: ['trash'],
  queryFn: async ({ signal }): Promise<TrashItem[]> => {
    const client = db()
    const [clients, projects, tasks, documents, files, journal, resources, events, time, finance] = await Promise.all([
      client.from('clients').select('id,name,deleted_at').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(limit).abortSignal(signal),
      client.from('projects').select('id,name,deleted_at').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(limit).abortSignal(signal),
      client.from('tasks').select('id,title,project_id,deleted_at').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(limit).abortSignal(signal),
      client.from('documents').select('id,title,project_id,document_type,deleted_at').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(limit).abortSignal(signal),
      client.from('attachments').select('id,display_name,project_id,deleted_at').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(limit).abortSignal(signal),
      client.from('journal_entries').select('id,title,project_id,deleted_at').eq('is_system', false).not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(limit).abortSignal(signal),
      client.from('resources').select('id,name,project_id,deleted_at').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(limit).abortSignal(signal),
      client.from('events').select('id,title,project_id,deleted_at').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(limit).abortSignal(signal),
      client.from('time_entries').select('id,description,project_id,deleted_at').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(limit).abortSignal(signal),
      client.from('finance_entries').select('id,description,kind,amount_minor,currency,project_id,deleted_at').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(limit).abortSignal(signal),
    ])
    return [
      ...rows(clients).map((row) => ({ kind: 'client' as const, id: row.id, title: row.name, deletedAt: row.deleted_at, projectId: null, detail: '' })),
      ...rows(projects).map((row) => ({ kind: 'project' as const, id: row.id, title: row.name, deletedAt: row.deleted_at, projectId: null, detail: '' })),
      ...rows(tasks).map((row) => ({ kind: 'task' as const, id: row.id, title: row.title, deletedAt: row.deleted_at, projectId: row.project_id, detail: '' })),
      ...rows(documents).map((row) => ({ kind: 'document' as const, id: row.id, title: row.title, deletedAt: row.deleted_at, projectId: row.project_id, detail: row.document_type === 'note' ? 'Nota' : 'Documento' })),
      ...rows(files).map((row) => ({ kind: 'file' as const, id: row.id, title: row.display_name, deletedAt: row.deleted_at, projectId: row.project_id, detail: '' })),
      ...rows(journal).map((row) => ({ kind: 'journal' as const, id: row.id, title: row.title, deletedAt: row.deleted_at, projectId: row.project_id, detail: '' })),
      ...rows(resources).map((row) => ({ kind: 'resource' as const, id: row.id, title: row.name, deletedAt: row.deleted_at, projectId: row.project_id, detail: '' })),
      ...rows(events).map((row) => ({ kind: 'event' as const, id: row.id, title: row.title, deletedAt: row.deleted_at, projectId: row.project_id, detail: '' })),
      ...rows(time).map((row) => ({ kind: 'time' as const, id: row.id, title: row.description || 'Entrada de tiempo', deletedAt: row.deleted_at, projectId: row.project_id, detail: '' })),
      ...rows(finance).map((row) => ({ kind: 'finance' as const, id: row.id, title: row.description || (row.kind === 'income' ? 'Ingreso' : 'Gasto') + ' de ' + (row.amount_minor / 100).toFixed(2) + ' ' + row.currency, deletedAt: row.deleted_at, projectId: row.project_id, detail: row.kind === 'income' ? 'Ingreso' : 'Gasto' })),
    ]
  },
})

export const refreshKeys = ['trash', 'clients', 'projects', 'tasks', 'documents', 'files', 'journal', 'resources', 'events', 'time-entries', 'finance', 'project-files']

export async function restoreItem(item: Pick<TrashItem, 'kind' | 'id'>) {
  if (item.kind === 'document') return setDocumentTrash(item.id, false)
  if (item.kind === 'file') return changeFile(item.id, { deleted_at: null })
  const { error } = await db().rpc('restore_trashed', { kind: item.kind, item_key: item.id })
  if (error?.code === '23514') throw new Error('Restaura primero el elemento del que depende.')
  if (error) throw new Error('No pudimos restaurar el elemento.')
}

export async function purgeItem(item: Pick<TrashItem, 'kind' | 'id'>) {
  if (item.kind === 'file') return purgeFile(item.id)
  if (item.kind === 'project') await purgeProjectFiles(item.id)
  const { error } = await db().rpc('purge_trashed', { kind: item.kind, item_key: item.id })
  if (error?.code === '23514') throw new Error('Envía primero toda la rama a la papelera.')
  if (error?.code === '23503') throw new Error(item.kind === 'project' ? 'No pudimos eliminar el proyecto porque aún tiene archivos o contenido en uso.' : 'El elemento sigue en uso o ya no está disponible.')
  if (error) throw new Error('No pudimos eliminar el elemento definitivamente.')
}

/** Los originales de un proyecto se borran antes que sus registros: la base de datos no puede tocar Storage. */
async function purgeProjectFiles(project: string) {
  const { data, error } = await db().from('attachments').select('id,deleted_at').eq('project_id', project).eq('upload_status', 'ready')
  if (error) throw new Error('No pudimos consultar los archivos del proyecto.')
  for (const file of data) {
    if (!file.deleted_at) await changeFile(file.id, { deleted_at: new Date().toISOString() })
    await purgeFile(file.id)
  }
}

/** Primero se prepara el registro, luego se borra el objeto físico y por último se elimina el registro. */
async function purgeFile(id: string) {
  const { data: path, error } = await db().rpc('begin_file_purge', { file_key: id })
  if (error || !path) throw new Error('No pudimos preparar la eliminación del archivo.')
  try {
    await fileStorage.removeOrphan(path)
  } catch {
    throw new Error('No pudimos borrar el archivo guardado. Quedó disponible en la biblioteca para reintentar.')
  }
  const { error: finished } = await db().rpc('finish_file_purge', { file_key: id })
  if (finished) throw new Error('El archivo se borró, pero no pudimos limpiar su registro. Inténtalo de nuevo.')
}
