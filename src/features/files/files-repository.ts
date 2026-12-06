import { queryOptions } from '@tanstack/react-query'
import { getSupabaseClient } from '@/lib/supabase/client'
import { allRows } from '@/features/workspace/repository'
import { fileMime } from '@/lib/storage/file-rules'
import { fileStorage } from '@/lib/storage/provider'
import type { Tables } from '@/types/database.generated'

export type Attachment = Tables<'attachments'>
const db = getSupabaseClient

export const filesQuery = queryOptions({
  queryKey: ['files'],
  queryFn: ({ signal }) => allRows((from, to) => db().from('attachments').select().order('created_at', { ascending: false }).order('id').range(from, to).abortSignal(signal)),
})

export const projectFilesQuery = queryOptions({
  queryKey: ['project-files'],
  queryFn: ({ signal }) => allRows((from, to) => db().from('project_file_collection').select('project_id,attachment_id').order('project_id').order('attachment_id').range(from, to).abortSignal(signal)),
})

export const storageUsageQuery = queryOptions({
  queryKey: ['storage-usage'],
  queryFn: async ({ signal }) => {
    const { data, error } = await db().rpc('attachment_usage').abortSignal(signal)
    if (error) throw new Error('No pudimos consultar cuánto espacio usas.')
    return data ?? 0
  },
})

async function sha256(file: File) {
  if (!globalThis.crypto?.subtle) return undefined
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function confirmUpload(id: string) {
  const { data, error } = await db().rpc('finish_attachment', { file_key: id })
  if (error || !data || data.upload_status !== 'ready') throw new Error('Todavía no pudimos confirmar la carga.')
  return data
}

export async function uploadAttachment(file: File, scope: { project?: string | undefined; folder?: string | undefined; signal?: AbortSignal } = {}) {
  const mime = fileMime(file)
  const hash = await sha256(file)
  scope.signal?.throwIfAborted()
  const { data: reserved, error } = await db().rpc('reserve_attachment', {
    file_name: file.name, file_type: mime, file_size: file.size,
    ...(hash ? { file_hash: hash } : {}),
    ...(scope.project ? { project_key: scope.project } : {}),
    ...(scope.folder?.trim() ? { folder_name: scope.folder.trim() } : {}),
  })
  if (error?.code === 'P0001') throw new Error('Alcanzaste el límite de almacenamiento de Hutrace.')
  if (error?.code === '23505') throw new Error('Ya hay una copia en la papelera. Restáurala para usar este archivo.')
  if (error || !reserved) throw new Error('No pudimos preparar la carga.')
  if (reserved.upload_status === 'ready') return reserved
  try {
    scope.signal?.throwIfAborted()
    await fileStorage.upload(reserved.storage_path, file, mime, scope.signal)
    return await confirmUpload(reserved.id)
  } catch (uploadError) {
    if (!scope.signal?.aborted) {
      // El servidor puede haber recibido el objeto aunque el navegador perdiera la respuesta.
      try { return await confirmUpload(reserved.id) } catch { /* sigue a reconciliación */ }
    }
    await db().rpc('reconcile_attachment', { file_key: reserved.id, discard: Boolean(scope.signal?.aborted) })
    if (scope.signal?.aborted) throw new DOMException('Carga cancelada', 'AbortError')
    throw uploadError
  }
}

export async function recoverUpload(file: Attachment) {
  if (file.upload_status === 'ready') return file
  return confirmUpload(file.id)
}

export async function discardUpload(file: Attachment) {
  const { error } = await db().rpc('reconcile_attachment', { file_key: file.id, discard: true })
  if (error) throw new Error('No pudimos descartar la carga.')
  const { data, error: readError } = await db().from('attachments').select('upload_status').eq('id', file.id).single()
  if (readError) throw new Error('No pudimos comprobar la carga.')
  if (data.upload_status === 'orphaned') {
    await fileStorage.removeOrphan(file.storage_path)
    const { error: cleaned } = await db().rpc('reconcile_attachment', { file_key: file.id, discard: true })
    if (cleaned) throw new Error('No pudimos actualizar el estado de la carga.')
  }
  if (data.upload_status === 'ready') throw new Error('Este archivo ya se guardó. Puedes enviarlo a la papelera.')
}

export async function getAttachment(id: string, signal?: AbortSignal) {
  const base = db().from('attachments').select().eq('id', id).eq('upload_status', 'ready').is('deleted_at', null)
  const { data, error } = await (signal ? base.abortSignal(signal) : base).maybeSingle()
  if (error || !data) throw new Error('El archivo no está disponible.')
  return data
}

export async function changeFile(id: string, values: { display_name?: string; virtual_folder?: string | null; deleted_at?: string | null }) {
  const { error } = await db().from('attachments').update(values).eq('id', id).select('id').single()
  if (error?.code === '23505') throw new Error('Ya hay una copia activa de este archivo.')
  if (error) throw new Error('No pudimos modificar el archivo.')
}

export function readFile(file: Attachment, signal?: AbortSignal) {
  return fileStorage.download(file.storage_path, signal)
}

export async function downloadFile(file: Attachment) {
  const blob = await readFile(file)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = file.display_name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
