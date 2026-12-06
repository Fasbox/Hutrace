import { Download, Eye, File, Folder, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { Empty, Field, FormDialog, Input, LoadFailure, PageHeader, Select } from '@/features/workspace/components'
import { useChange } from '@/features/workspace/use-change'
import { canPreview, formatBytes, STORAGE_BUDGET } from '@/lib/storage/file-rules'
import { changeFile, discardUpload, downloadFile, filesQuery, projectFilesQuery, recoverUpload, storageUsageQuery, type Attachment } from './files-repository'
import { FilePreview } from './file-preview'
import { UploadControl } from './upload-control'

const views = { active: 'Biblioteca', trash: 'Papelera', uploads: 'Cargas pendientes' } as const
const keys = ['files', 'project-files', 'storage-usage']

export default function FilesPage() {
  return <><PageHeader title="Archivos" /><FilesWorkspace /></>
}

export function FilesWorkspace({ projectId, readOnly = false }: { projectId?: string; readOnly?: boolean }) {
  const files = useQuery(filesQuery)
  const links = useQuery({ ...projectFilesQuery, enabled: Boolean(projectId) })
  const usage = useQuery(storageUsageQuery)
  const change = useChange()
  const [view, setView] = useState<keyof typeof views>('active')
  const [search, setSearch] = useState('')
  const [folder, setFolder] = useState('')
  const [editing, setEditing] = useState<Attachment>()
  const [preview, setPreview] = useState<Attachment>()

  const linked = new Set(links.data?.filter((entry) => entry.project_id === projectId).map((entry) => entry.attachment_id))
  const scoped = (files.data ?? []).filter((file) => !projectId || linked.has(file.id))
  const active = scoped.filter((file) => !file.deleted_at && file.upload_status === 'ready')
  const folders = Array.from(new Set(active.flatMap((file) => file.virtual_folder ? [file.virtual_folder] : []))).sort()
  const currentFolder = folders.includes(folder) ? folder : ''
  const items = (view === 'active' ? active.filter((file) => !currentFolder || file.virtual_folder === currentFolder) :
    scoped.filter((file) => view === 'trash' ? file.deleted_at && file.upload_status === 'ready' : ['reserved', 'failed', 'orphaned'].includes(file.upload_status)))
    .filter((file) => (file.display_name + ' ' + (file.virtual_folder ?? '')).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))

  if (files.isPending || (projectId && links.isPending)) return <RouteSkeleton />
  if (files.isError || (projectId && links.isError)) {
    return <LoadFailure retry={() => { void files.refetch(); if (projectId) void links.refetch() }} />
  }

  return (
    <div className="grid min-w-0 gap-4">
      {usage.isSuccess && <div className="grid gap-1 rounded-lg border border-border bg-card p-3 text-sm">
        <div className="flex flex-wrap justify-between gap-1"><span>Espacio usado</span><span>{formatBytes(usage.data)} de {formatBytes(STORAGE_BUDGET)}</span></div>
        <progress aria-label="Espacio usado" max={STORAGE_BUDGET} value={usage.data} className="h-2 w-full accent-primary" />
        {usage.data >= STORAGE_BUDGET * 0.8 && <p className="text-muted-foreground">Te acercas al límite de almacenamiento.</p>}
      </div>}
      <div className="flex flex-wrap gap-1" role="group" aria-label="Vistas de archivos">
        {Object.entries(views).map(([value, label]) => <Button key={value} variant={view === value ? 'secondary' : 'ghost'}
          aria-pressed={view === value} onClick={() => setView(value as keyof typeof views)}>{label}</Button>)}
      </div>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
        <Input type="search" aria-label="Buscar archivos" placeholder="Buscar archivos…" value={search} onChange={(event) => setSearch(event.target.value)} />
        {view === 'active' && <Select aria-label="Filtrar por carpeta" value={currentFolder} onChange={(event) => setFolder(event.target.value)}>
          <option value="">Todas las carpetas</option>
          {folders.map((name) => <option key={name} value={name}>{name}</option>)}
        </Select>}
      </div>
      {view === 'active' && !readOnly && <UploadControl project={projectId} folder={currentFolder} drop />}
      {items.length ? <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {items.map((file) => <li key={file.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
          <File className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="wrap-anywhere text-sm font-medium">{file.display_name}</p>
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              {formatBytes(file.size_bytes)} {file.virtual_folder && <><Folder className="size-3" />{file.virtual_folder}</>}
            </p>
          </div>
          {view === 'active' && <div className="flex flex-wrap gap-1">
            {canPreview(file.mime_type) && <Button type="button" size="icon" variant="ghost" aria-label={'Ver ' + file.display_name} onClick={() => setPreview(file)}><Eye className="size-4" /></Button>}
            <Button type="button" size="icon" variant="ghost" aria-label={'Descargar ' + file.display_name}
              onClick={() => void downloadFile(file).catch(() => toast.error('No pudimos descargar el archivo.'))}><Download className="size-4" /></Button>
            {!readOnly && <>
              <Button type="button" size="icon" variant="ghost" aria-label={'Editar ' + file.display_name} onClick={() => setEditing(file)}><Pencil className="size-4" /></Button>
              <Button type="button" size="icon" variant="ghost" disabled={change.busy} aria-label={'Enviar a la papelera ' + file.display_name} onClick={() => {
                if (window.confirm('¿Enviar este archivo a la papelera?')) change.act(() => changeFile(file.id, { deleted_at: new Date().toISOString() }), keys)
              }}><Trash2 className="size-4 text-destructive" /></Button>
            </>}
          </div>}
          {view === 'trash' && !readOnly && <Button size="sm" variant="outline" disabled={change.busy}
            onClick={() => change.act(() => changeFile(file.id, { deleted_at: null }), keys)}><RotateCcw className="size-4" />Restaurar</Button>}
          {view === 'uploads' && !readOnly && <div className="flex flex-wrap gap-1">
            {file.upload_status === 'reserved' && <Button size="sm" variant="outline" disabled={change.busy} onClick={() => change.act(() => recoverUpload(file), keys)}>Comprobar carga</Button>}
            <Button size="sm" variant="ghost" disabled={change.busy} onClick={() => {
              if (window.confirm('¿Descartar esta carga?')) change.act(() => discardUpload(file), keys)
            }}>Descartar</Button>
          </div>}
        </li>)}
      </ul> : <Empty title={search || (view === 'active' && currentFolder) ? 'No hay archivos que coincidan' : view === 'trash' ? 'La papelera está vacía' : view === 'uploads' ? 'No hay cargas pendientes' : 'Aún no hay archivos'} />}
      {editing && <FormDialog title="Editar archivo" onClose={() => setEditing(undefined)} onSave={async (form) => {
        const values = new FormData(form)
        const rawName = values.get('name')
        const rawFolder = values.get('folder')
        const name = typeof rawName === 'string' ? rawName.trim() : ''
        const folderName = typeof rawFolder === 'string' ? rawFolder.trim() : ''
        if (!name) throw new Error('Escribe un nombre.')
        await change.run(() => changeFile(editing.id, { display_name: name, virtual_folder: folderName || null }), keys)
      }}>
        <Field label="Nombre"><Input name="name" required maxLength={255} defaultValue={editing.display_name} /></Field>
        <Field label="Carpeta"><Input name="folder" maxLength={160} defaultValue={editing.virtual_folder ?? ''} placeholder="Sin carpeta" /></Field>
      </FormDialog>}
      {preview && <FilePreview key={preview.id} file={preview} onClose={() => setPreview(undefined)} />}
    </div>
  )
}
