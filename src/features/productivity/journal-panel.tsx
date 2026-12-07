import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { Button } from '@/components/ui/button'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { documentHref, documentsQuery } from '@/features/documents/documents-repository'
import { filesQuery } from '@/features/files/files-repository'
import { Badge, CreateButton, Empty, Field, FormDialog, Input, LoadFailure, Options, Select, TextArea } from '@/features/workspace/components'
import { labelFor, normalizeSearch } from '@/features/workspace/model'
import { tasksQuery } from '@/features/workspace/repository'
import { useChange } from '@/features/workspace/use-change'
import type { TablesInsert } from '@/types/database.generated'
import { ActivityList } from './activity-list'
import { activityTime, bogotaInput, bogotaTimestamp, formText, journalTypes, requiredText } from './format'
import { commitmentToTask, journalQuery, saveJournal, trashItem, type JournalEntry } from './repository'

const manualTypes = Object.fromEntries(Object.entries(journalTypes).filter(([key]) => key !== 'system'))

function RichText({ text }: { text: string }) {
  if (!text) return null
  return <div className="grid min-w-0 gap-2 wrap-anywhere text-sm text-muted-foreground [&_a]:text-primary [&_a]:underline [&_li]:ml-5 [&_ol]:list-decimal [&_pre]:overflow-auto [&_ul]:list-disc">
    <ReactMarkdown skipHtml disallowedElements={['img']} components={{ a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> }}>{text}</ReactMarkdown>
  </div>
}

export default function JournalPanel({ projectId, readOnly }: { projectId: string; readOnly: boolean }) {
  const entries = useQuery(journalQuery(projectId))
  const documents = useQuery(documentsQuery)
  const tasks = useQuery(tasksQuery)
  const files = useQuery(filesQuery)
  const change = useChange()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [newEntry, setNewEntry] = useState(false)
  const [automatic, setAutomatic] = useState(false)
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const selected = entries.data?.find((entry) => entry.id === params.get('entrada'))
  const rows = entries.data?.filter((entry) => !entry.is_system && (!filter || entry.entry_type === filter) &&
    normalizeSearch(entry.title + ' ' + entry.plain_text).includes(normalizeSearch(search))) ?? []

  function open(id?: string) {
    const next = new URLSearchParams(params)
    if (id) next.set('entrada', id)
    else next.delete('entrada')
    setParams(next, { replace: true })
  }

  if (entries.isPending) return <RouteSkeleton />
  if (entries.isError) return <LoadFailure retry={() => void entries.refetch()} />
  return <section className="grid gap-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Vistas de bitácora">
        <Button variant={automatic ? 'ghost' : 'secondary'} aria-pressed={!automatic} onClick={() => setAutomatic(false)}>Entradas manuales</Button>
        <Button variant={automatic ? 'secondary' : 'ghost'} aria-pressed={automatic} onClick={() => setAutomatic(true)}>Actividad automática</Button>
      </div>
      {!automatic && !readOnly && <CreateButton onClick={() => setNewEntry(true)}>Nueva entrada</CreateButton>}
    </div>
    {automatic ? <ActivityList project={projectId} limit={24} /> : <>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]">
        <Input type="search" aria-label="Buscar en la bitácora" placeholder="Buscar en la bitácora…" value={search} onChange={(event) => setSearch(event.target.value)} />
        <Select aria-label="Tipo de entrada" value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="">Todos los tipos</option><Options labels={manualTypes} />
        </Select>
      </div>
      {rows.length ? <ul className="grid gap-3">{rows.map((entry) => {
        const linkedPage = documents.data?.find((page) => page.id === entry.document_id && !page.deleted_at)
        const linkedTask = tasks.data?.find((task) => task.id === entry.task_id)
        const linkedFile = files.data?.find((file) => file.id === entry.attachment_id && !file.deleted_at && file.upload_status === 'ready')
        const converted = tasks.data?.find((task) => task.id === entry.converted_task_id)
        return <li key={entry.id} className="grid gap-2 rounded-lg border border-border bg-card p-4">
          <header className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><Badge>{labelFor(journalTypes, entry.entry_type)}</Badge><time className="text-xs text-muted-foreground" dateTime={entry.occurred_at}>{activityTime.format(new Date(entry.occurred_at))}</time></div>
              <h3 className="mt-1 wrap-anywhere font-semibold">{entry.title}</h3>
            </div>
            {!readOnly && <>
              <Button size="icon" variant="ghost" aria-label={'Editar ' + entry.title} onClick={() => open(entry.id)}><Pencil className="size-4" /></Button>
              <Button size="icon" variant="ghost" aria-label={'Enviar a la papelera ' + entry.title} disabled={change.busy}
                onClick={() => { if (window.confirm('¿Enviar esta entrada a la papelera?')) change.act(() => trashItem('journal_entries', entry.id), ['journal']) }}><Trash2 className="size-4 text-destructive" /></Button>
            </>}
          </header>
          <RichText text={entry.plain_text} />
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {entry.task_id && (linkedTask ? <Link className="text-primary hover:underline" to={'/proyectos/' + linkedTask.project_id + '?panel=tareas&tarea=' + linkedTask.id}>{linkedTask.title}</Link> : <span className="text-muted-foreground">Tarea no disponible</span>)}
            {entry.document_id && (linkedPage ? <Link className="text-primary hover:underline" to={documentHref(linkedPage)}>{linkedPage.title}</Link> : <span className="text-muted-foreground">Documento no disponible</span>)}
            {entry.attachment_id && (linkedFile ? <Link className="text-primary hover:underline" to={'/archivos?archivo=' + linkedFile.id}>{linkedFile.display_name}</Link> : <span className="text-muted-foreground">Archivo no disponible</span>)}
          </div>
          {entry.entry_type === 'commitment' && (entry.converted_task_id ? converted && <Link className="justify-self-start text-sm text-primary hover:underline" to={'/proyectos/' + converted.project_id + '?panel=tareas&tarea=' + converted.id}>Abrir tarea del compromiso</Link> :
            !readOnly && <Button type="button" size="sm" variant="outline" className="justify-self-start" disabled={change.busy} onClick={() => {
              void change.run(() => commitmentToTask(entry.id), ['journal', 'tasks']).then((id) => {
                if (typeof id === 'string') void navigate('/proyectos/' + projectId + '?panel=tareas&tarea=' + id)
              }).catch(() => undefined)
            }}>Convertir en tarea</Button>)}
        </li>
      })}</ul> : <Empty title={search || filter ? 'Sin resultados' : 'Aún no hay entradas en la bitácora'} />}
    </>}
    {(newEntry || selected) && <JournalDialog key={selected?.id ?? 'new'} entry={selected} readOnly={readOnly} projectId={projectId}
      tasks={tasks.data ?? []} pages={documents.data ?? []} files={files.data ?? []} onClose={() => { setNewEntry(false); open() }}
      onSave={async (values) => { await change.run(() => saveJournal(values, selected?.id), ['journal']) }} />}
  </section>
}

function JournalDialog({ entry, readOnly, projectId, tasks, pages, files, onClose, onSave }: {
  entry: JournalEntry | undefined; readOnly: boolean; projectId: string;
  tasks: { id: string; title: string; project_id: string }[]; pages: { id: string; title: string; deleted_at: string | null }[];
  files: { id: string; display_name: string; deleted_at: string | null; upload_status: string }[];
  onClose: () => void; onSave: (value: TablesInsert<'journal_entries'>) => Promise<void>;
}) {
  const [text, setText] = useState(entry?.plain_text ?? '')
  const [openedAt] = useState(() => new Date())
  const [preview, setPreview] = useState(readOnly)
  return <FormDialog title={entry?.title ?? 'Nueva entrada'} readOnly={readOnly} onClose={onClose} onSave={async (form) => {
    const data = new FormData(form)
    await onSave({
      project_id: projectId, title: requiredText(data, 'title', 'Escribe un título.'), entry_type: formText(data, 'type'),
      occurred_at: bogotaTimestamp(formText(data, 'when')), plain_text: text,
      content: text ? [{ type: 'markdown', text }] : [], task_id: formText(data, 'task') || null,
      document_id: formText(data, 'document') || null, attachment_id: formText(data, 'attachment') || null,
    })
  }}>
    <Field label="Título"><Input name="title" required maxLength={500} defaultValue={entry?.title} /></Field>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Tipo"><Select name="type" defaultValue={entry?.entry_type ?? 'progress'}><Options labels={manualTypes} /></Select></Field>
      <Field label="Fecha y hora"><Input name="when" type="datetime-local" required defaultValue={bogotaInput(entry?.occurred_at ?? openedAt)} /></Field>
    </div>
    <div className="grid gap-2">
      {!readOnly && <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-medium" htmlFor="journal-content">Contenido</label>
        <div className="flex flex-wrap gap-1">
          {Object.entries({ Negrita: '**texto**', Cursiva: '*texto*', Lista: '\n- elemento', Enlace: '[texto](https://)' }).map(([label, marker]) =>
            <Button key={label} size="sm" type="button" variant="ghost" onClick={() => { setText((value) => value + (value ? ' ' : '') + marker); setPreview(false) }}>{label}</Button>)}
          <Button size="sm" type="button" variant="outline" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Editar contenido' : 'Vista previa'}</Button>
        </div>
      </div>}
      {!preview && <TextArea id="journal-content" value={text} onChange={(event) => setText(event.target.value)} maxLength={20000} />}
      {preview && <div className="min-h-16 rounded-md border border-border p-3"><RichText text={text} /></div>}
    </div>
    <Field label="Tarea vinculada"><Select name="task" defaultValue={entry?.task_id ?? ''}><option value="">Sin tarea</option>
      {entry?.task_id && !tasks.some((task) => task.id === entry.task_id) && <option value={entry.task_id}>Tarea no disponible</option>}
      {tasks.filter((task) => task.project_id === projectId || task.id === entry?.task_id).map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
    </Select></Field>
    <Field label="Documento o nota"><Select name="document" defaultValue={entry?.document_id ?? ''}><option value="">Sin documento</option>
      {entry?.document_id && !pages.some((page) => page.id === entry.document_id && !page.deleted_at) && <option value={entry.document_id}>Documento no disponible</option>}
      {pages.filter((page) => !page.deleted_at).map((page) => <option key={page.id} value={page.id}>{page.title}</option>)}
    </Select></Field>
    <Field label="Archivo adjunto"><Select name="attachment" defaultValue={entry?.attachment_id ?? ''}><option value="">Sin archivo</option>
      {entry?.attachment_id && !files.some((file) => file.id === entry.attachment_id && !file.deleted_at && file.upload_status === 'ready') && <option value={entry.attachment_id}>Archivo no disponible</option>}
      {files.filter((file) => !file.deleted_at && file.upload_status === 'ready').map((file) => <option key={file.id} value={file.id}>{file.display_name}</option>)}
    </Select></Field>
  </FormDialog>
}
