import { queryOptions } from '@tanstack/react-query'
import { allRows } from '@/features/workspace/repository'
import { getSupabaseClient } from '@/lib/supabase/client'
import type { Json, Tables } from '@/types/database.generated'
import { RevisionConflict } from './revision-save'

const db = getSupabaseClient
const metadata = 'id,user_id,project_id,parent_id,document_type,title,position,is_pinned,updated_at,deleted_at'
export type DocumentKind = 'document' | 'note'
export type DocumentEntry = Pick<Tables<'documents'>, 'id' | 'user_id' | 'project_id' | 'parent_id' | 'document_type' | 'title' | 'position' | 'is_pinned' | 'updated_at' | 'deleted_at'>
export type DocumentRecord = Tables<'documents'>

export function documentHref(page: Pick<DocumentEntry, 'document_type' | 'id'>) {
  return (page.document_type === 'note' ? '/notas' : '/documentos') + '?doc=' + page.id
}

export const documentsQuery = queryOptions({
  queryKey: ['documents'],
  queryFn: ({ signal }) => allRows((from, to) => db().from('documents').select(metadata)
    .order('position').order('id').range(from, to).abortSignal(signal)),
})

export async function getDocument(id: string, signal?: AbortSignal) {
  const base = db().from('documents').select().eq('id', id)
  const { data, error } = await (signal ? base.abortSignal(signal) : base).maybeSingle()
  if (error || !data) throw new Error('El documento no está disponible.')
  return data
}

export function documentQuery(id: string) {
  return queryOptions({
    queryKey: ['document', id],
    queryFn: ({ signal }) => getDocument(id, signal),
  })
}

export async function createDocument(title: string, project: string | null, parent: string | null, kind: DocumentKind = 'document') {
  const { data, error } = await db().from('documents').insert({ title, project_id: project, parent_id: parent, document_type: kind }).select('id').single()
  if (error) throw new Error('No pudimos crear el documento.')
  return data.id
}

export async function convertNote(id: string, project: string, makeTask: boolean) {
  const { data, error } = await db().rpc('convert_note', { note_key: id, project_key: project, make_task: makeTask })
  if (error || !data) throw new Error('No pudimos convertir la nota.')
  return data
}

export async function linkNote(id: string, task: string) {
  const { error } = await db().from('task_documents').insert({ document_id: id, task_id: task })
  if (error && error.code !== '23505') throw new Error('No pudimos vincular la nota a la tarea.')
}

export async function updateDocument(id: string, values: { title?: string; is_pinned?: boolean }) {
  const { error } = await db().from('documents').update(values).eq('id', id).select('id').single()
  if (error) throw new Error('No pudimos actualizar el documento.')
}

export async function moveDocument(id: string, project: string | null, parent: string | null) {
  const { error } = await db().rpc('move_document', {
    document_key: id, ...(project ? { project_key: project } : {}), ...(parent ? { parent_key: parent } : {}),
  })
  if (error) throw new Error('No pudimos mover el documento a esa ubicación.')
}

export async function setDocumentTrash(id: string, trashed: boolean) {
  const { error } = await db().rpc('set_document_trash', { document_key: id, trashed })
  if (error) throw new Error(trashed ? 'No pudimos enviar el documento a la papelera.' : 'No pudimos restaurar el documento.')
}

export async function duplicateDocument(id: string) {
  const { data, error } = await db().rpc('duplicate_document', { document_key: id })
  if (error || !data) throw new Error('No pudimos duplicar el documento.')
  return data
}

export async function saveRevision(id: string, revision: number, content: Json) {
  const { data, error } = await db().rpc('save_document_revision', { document_id: id, expected_revision: revision, next_content: content })
  if (error?.code === '40001') throw new RevisionConflict()
  if (error || !data) throw new Error('No pudimos guardar tus cambios.')
  return data.revision
}

export function documentVersionsQuery(id: string) {
  return queryOptions({
    queryKey: ['document-versions', id],
    queryFn: async ({ signal }) => {
      const { data, error } = await db().from('document_versions').select('id,revision,title,plain_text,created_at')
        .eq('document_id', id).order('revision', { ascending: false }).abortSignal(signal)
      if (error) throw new Error('No pudimos consultar el historial.')
      return data
    },
  })
}

export async function restoreDocumentVersion(version: string) {
  const { error } = await db().rpc('restore_document_version', { version_key: version })
  if (error?.code === '23503') throw new Error('Esta versión usa archivos que ya no existen o el documento no está disponible.')
  if (error?.code === '40001') throw new Error('El documento cambió mientras restaurabas. Inténtalo de nuevo.')
  if (error) throw new Error('No pudimos restaurar la versión.')
}
