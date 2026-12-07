import { useQuery } from '@tanstack/react-query'
import { Download, Eye, Link2, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { documentHref, documentsQuery } from '@/features/documents/documents-repository'
import { FilePreview } from '@/features/files/file-preview'
import { downloadFile, filesQuery, type Attachment } from '@/features/files/files-repository'
import { UploadControl } from '@/features/files/upload-control'
import { LoadFailure, Select } from '@/features/workspace/components'
import type { Task } from '@/features/workspace/model'
import { useChange } from '@/features/workspace/use-change'
import { canPreview } from '@/lib/storage/file-rules'
import { getSupabaseClient } from '@/lib/supabase/client'

const db = getSupabaseClient

async function getFileLinks(task: string, signal: AbortSignal) {
  const { data, error } = await db().from('task_attachments').select('attachment_id').eq('task_id', task).abortSignal(signal)
  if (error) throw new Error('No pudimos consultar los archivos de la tarea.')
  return data
}

async function getDocumentLinks(task: string, signal: AbortSignal) {
  const { data, error } = await db().from('task_documents').select('document_id').eq('task_id', task).abortSignal(signal)
  if (error) throw new Error('No pudimos consultar los documentos de la tarea.')
  return data
}

async function updateFileLink(task: string, id: string, remove = false) {
  const table = db().from('task_attachments')
  const { error } = await (remove ? table.delete().eq('task_id', task).eq('attachment_id', id) : table.insert({ task_id: task, attachment_id: id }))
  if (error && error.code !== '23505') throw new Error('No pudimos modificar el archivo adjunto.')
}

async function updateDocumentLink(task: string, id: string, remove = false) {
  const table = db().from('task_documents')
  const { error } = await (remove ? table.delete().eq('task_id', task).eq('document_id', id) : table.insert({ task_id: task, document_id: id }))
  if (error && error.code !== '23505') throw new Error('No pudimos modificar el enlace al documento.')
}

export default function TaskMaterials({ task, readOnly = false }: { task: Task; readOnly?: boolean }) {
  const documents = useQuery(documentsQuery)
  const files = useQuery(filesQuery)
  const docLinks = useQuery({ queryKey: ['task-documents', task.id], queryFn: ({ signal }) => getDocumentLinks(task.id, signal) })
  const fileLinks = useQuery({ queryKey: ['task-attachments', task.id], queryFn: ({ signal }) => getFileLinks(task.id, signal) })
  const change = useChange()
  const [page, setPage] = useState('')
  const [attachment, setAttachment] = useState('')
  const [preview, setPreview] = useState<Attachment>()
  const documentIds = docLinks.data?.map((link) => link.document_id) ?? []
  const fileIds = fileLinks.data?.map((link) => link.attachment_id) ?? []
  const pages = (documents.data ?? []).filter((item) => !item.deleted_at)
  const availableFiles = (files.data ?? []).filter((item) => !item.deleted_at && item.upload_status === 'ready')

  if (documents.isError || files.isError || docLinks.isError || fileLinks.isError) return <LoadFailure retry={() => {
    if (documents.isError) void documents.refetch()
    if (files.isError) void files.refetch()
    if (docLinks.isError) void docLinks.refetch()
    if (fileLinks.isError) void fileLinks.refetch()
  }} />

  const busy = change.busy || documents.isPending || files.isPending || docLinks.isPending || fileLinks.isPending
  return <>
    <section className="grid gap-2 border-t border-border px-5 py-4">
      <h3 className="text-sm font-semibold">Documentos y notas vinculados</h3>
      {!documentIds.length && !busy && <p className="text-sm text-muted-foreground">Sin documentos vinculados.</p>}
      <ul className="grid gap-1">{documentIds.map((id) => {
        const document = pages.find((item) => item.id === id)
        return <li key={id} className="flex items-center gap-2 text-sm">
          {document ? <Link className="min-w-0 flex-1 wrap-anywhere text-primary hover:underline" to={documentHref(document)} target="_blank" rel="noopener noreferrer">{document.title}</Link> :
            <span className="flex-1 text-muted-foreground">Documento no disponible</span>}
          {!readOnly && <Button type="button" size="icon" variant="ghost" aria-label={'Quitar enlace a ' + (document?.title ?? 'documento')} disabled={busy}
            onClick={() => change.act(() => updateDocumentLink(task.id, id, true), ['task-documents'])}><X className="size-4" /></Button>}
        </li>
      })}</ul>
      {!readOnly && <div className="flex gap-2">
        <Select aria-label="Seleccionar documento" value={page} disabled={busy} onChange={(event) => setPage(event.target.value)}>
          <option value="">Seleccionar documento</option>
          {pages.filter((item) => !documentIds.includes(item.id)).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </Select>
        <Button type="button" variant="outline" size="icon" disabled={!page || busy} aria-label="Vincular documento" onClick={() => {
          void change.run(() => updateDocumentLink(task.id, page), ['task-documents']).then(() => setPage('')).catch(() => undefined)
        }}><Link2 className="size-4" /></Button>
      </div>}
    </section>
    <section className="grid gap-2 border-t border-border px-5 py-4">
      <h3 className="text-sm font-semibold">Archivos adjuntos</h3>
      {!fileIds.length && !busy && <p className="text-sm text-muted-foreground">Sin archivos adjuntos.</p>}
      <ul className="grid gap-1">{fileIds.map((id) => {
        const file = availableFiles.find((item) => item.id === id)
        return <li key={id} className="flex flex-wrap items-center gap-1 text-sm">
          <span className="min-w-0 flex-1 wrap-anywhere">{file?.display_name ?? 'Archivo no disponible'}</span>
          {file && <>
            {canPreview(file.mime_type) && <Button type="button" size="icon" variant="ghost" aria-label={'Ver ' + file.display_name} onClick={() => setPreview(file)}><Eye className="size-4" /></Button>}
            <Button type="button" size="icon" variant="ghost" aria-label={'Descargar ' + file.display_name}
              onClick={() => void downloadFile(file).catch(() => toast.error('No pudimos descargar el archivo.'))}><Download className="size-4" /></Button>
          </>}
          {!readOnly && <Button type="button" size="icon" variant="ghost" aria-label={'Quitar ' + (file?.display_name ?? 'archivo')} disabled={busy}
            onClick={() => change.act(() => updateFileLink(task.id, id, true), ['task-attachments', 'project-files'])}><X className="size-4" /></Button>}
        </li>
      })}</ul>
      {!readOnly && <>
        <UploadControl project={task.project_id ?? undefined} uploaded={(file) => updateFileLink(task.id, file.id)} />
        <div className="flex gap-2">
          <Select aria-label="Seleccionar archivo de la biblioteca" value={attachment} disabled={busy} onChange={(event) => setAttachment(event.target.value)}>
            <option value="">Seleccionar de la biblioteca</option>
            {availableFiles.filter((item) => !fileIds.includes(item.id)).map((item) => <option key={item.id} value={item.id}>{item.display_name}</option>)}
          </Select>
          <Button type="button" size="icon" variant="outline" disabled={!attachment || busy} aria-label="Adjuntar archivo de la biblioteca" onClick={() => {
            void change.run(() => updateFileLink(task.id, attachment), ['task-attachments', 'project-files']).then(() => setAttachment('')).catch(() => undefined)
          }}><Link2 className="size-4" /></Button>
        </div>
      </>}
    </section>
    {preview && <FilePreview key={preview.id} file={preview} onClose={() => setPreview(undefined)} />}
  </>
}
