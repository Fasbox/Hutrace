import { Plus, Trash2, Copy, CornerDownRight } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import Markdown from 'react-markdown'
import { Button } from '@/components/ui/button'
import { Field, FormDialog, Input, LoadFailure, Options, Select, TextArea } from '@/features/workspace/components'
import { labelFor, priority, readForm, recurrenceUnits, taskForm, taskStatus, type Project, type Task } from '@/features/workspace/model'
import { addChecklistItem, checklistQuery, duplicateTask, saveTask, taskLinksQuery, trashTask, updateChecklistItem } from '@/features/workspace/repository'
import { TagEditor } from '@/features/workspace/tag-editor'
import { useChange } from '@/features/workspace/use-change'
import TaskMaterials from './task-materials'

export function TaskChecklist({ task }: { task: Task }) {
  const checklist = useQuery(checklistQuery(task.id))
  const change = useChange()
  const [title, setTitle] = useState('')

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!title.trim()) return
    void change.run(() => addChecklistItem(task.id, title), ['checklist']).then(() => setTitle('')).catch(() => undefined)
  }

  return (
    <section className="grid gap-2 border-t border-border px-5 py-4">
      <h3 className="text-sm font-semibold">Lista de verificación</h3>
      {checklist.isError && <LoadFailure retry={() => void checklist.refetch()} />}
      <ul className="divide-y divide-border">
        {checklist.data?.map((item) => (
          <li key={item.id} className="flex items-center gap-2">
            <label className="flex min-h-10 min-w-0 flex-1 items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 shrink-0 accent-primary" disabled={change.busy} checked={item.is_completed}
                onChange={(event) => {
                  const checked = event.target.checked
                  change.act(() => updateChecklistItem(item.id, { is_completed: checked }), ['checklist'])
                }} />
              <span className={`break-all ${item.is_completed ? 'text-muted-foreground line-through' : ''}`}>{item.title}</span>
            </label>
            <Button type="button" variant="ghost" size="icon" disabled={change.busy} aria-label={`Quitar ${item.title}`} onClick={() => change.act(() => updateChecklistItem(item.id, { deleted_at: new Date().toISOString() }), ['checklist'])}><Trash2 className="size-4" /></Button>
          </li>
        ))}
      </ul>
      <form className="flex gap-2" onSubmit={add}>
        <Input aria-label="Nuevo elemento" placeholder="Añadir un elemento…" value={title} maxLength={500} onChange={(event) => setTitle(event.target.value)} />
        <Button type="submit" variant="outline" size="icon" aria-label="Añadir elemento" disabled={!title.trim() || change.busy}><Plus className="size-4" /></Button>
      </form>
    </section>
  )
}

export function TaskEditor({ task, parent, project, projects, tasks, onClose, onOpen, onChild }: {
  task?: Task | undefined; parent?: Task | undefined; project?: string | undefined
  projects: Project[]; tasks: Task[]; onClose: () => void; onOpen: (id: string) => void; onChild: (task: Task) => void
}) {
  const linkQuery = useQuery({ ...taskLinksQuery, enabled: Boolean(task) })
  const change = useChange()
  const nextTask = useRef<string | undefined>(undefined)
  const [description, setDescription] = useState(task?.plain_text ?? '')
  const [preview, setPreview] = useState(false)
  const children = task ? tasks.filter((entry) => entry.parent_id === task.id) : []
  const chosen = task?.project_id ?? parent?.project_id ?? project ?? ''
  const canEdit = projects.some((entry) => entry.id === chosen && !entry.archived_at && !entry.deleted_at) || !chosen
  const available = projects.filter((entry) => !entry.archived_at && !entry.deleted_at || entry.id === chosen)

  return (
    <FormDialog
      title={task ? 'Editar tarea' : parent ? 'Nueva subtarea' : 'Nueva tarea'}
      side
      readOnly={!canEdit}
      onClose={() => { if (nextTask.current) onOpen(nextTask.current); else onClose() }}
      onSave={async (form) => {
        const formData = readForm(taskForm, form)
        const saved = await change.run(() => saveTask(formData, task, parent), ['tasks'])
        if (!task && typeof saved === 'string') nextTask.current = saved
      }}
      actions={task && canEdit && (
        <>
          <Button variant="ghost" type="button" disabled={change.busy} onClick={() => {
            void change.run(() => duplicateTask(task.id), ['tasks', 'checklist', 'task-tags']).then((id) => {
              if (typeof id === 'string') onOpen(id)
            }).catch(() => undefined)
          }}><Copy className="size-4" />Duplicar</Button>
          <Button variant="ghost" type="button" disabled={change.busy} aria-label="Enviar tarea a la papelera" onClick={() => {
            if (window.confirm('¿Enviar esta tarea y sus subtareas a la papelera?')) {
              void change.run(() => trashTask(task.id), ['tasks']).then(onClose).catch(() => undefined)
            }
          }}><Trash2 className="size-4 text-destructive" /></Button>
        </>
      )}
      details={task && (
        <>
          {canEdit && <>
          <TaskChecklist key={task.id} task={task} />
          <section className="grid gap-2 border-t border-border px-5 py-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Subtareas</h3>
              <Button type="button" size="sm" variant="outline" onClick={() => onChild(task)}><Plus className="size-4" />Nueva subtarea</Button>
            </div>
            {children.map((child) => (
              <button type="button" key={child.id} onClick={() => onOpen(child.id)} className="flex items-center gap-2 rounded-md p-2 text-left text-sm hover:bg-muted">
                <CornerDownRight className="size-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 break-all">{child.title}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{labelFor(taskStatus, child.status)}</span>
              </button>
            ))}
            {!children.length && <p className="text-sm text-muted-foreground">Sin subtareas.</p>}
          </section>
          {linkQuery.isSuccess && <TagEditor kind="task" id={task.id} selected={linkQuery.data.filter((link) => link.task_id === task.id).map((link) => link.tag_id)} />}
          </>}
          <TaskMaterials key={task.id} task={task} readOnly={!canEdit} />
        </>
      )}
    >
      {!canEdit && <p className="text-sm text-muted-foreground">Restaura el proyecto para editar sus tareas.</p>}
      {parent && <p className="break-all text-sm text-muted-foreground">Subtarea de {parent.title}</p>}
      {task?.parent_id && <button type="button" className="text-left text-sm text-primary hover:underline" onClick={() => { if (task.parent_id) onOpen(task.parent_id) }}>Abrir tarea principal</button>}
      <Field label="Título"><Input name="title" maxLength={500} required defaultValue={task?.title} /></Field>
      {parent ? <input type="hidden" name="project_id" value={chosen} /> : (
        <Field label="Proyecto">
          <Select name="project_id" required defaultValue={chosen}>
            <option value="">Seleccionar proyecto</option>
            {available.map((entry) => <option value={entry.id} key={entry.id}>{entry.name}</option>)}
          </Select>
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Estado"><Select name="status" defaultValue={task?.status ?? 'pending'}><Options labels={taskStatus} /></Select></Field>
        <Field label="Prioridad"><Select name="priority" defaultValue={task?.priority ?? 'medium'}><Options labels={priority} /></Select></Field>
        <Field label="Inicio"><Input type="date" name="start_date" defaultValue={task?.start_date ?? ''} /></Field>
        <Field label="Vencimiento"><Input type="date" name="due_date" defaultValue={task?.due_date ?? ''} /></Field>
        <Field label="Repetir"><Select name="recurrence_unit" defaultValue={task?.recurrence_unit ?? ''}><Options labels={recurrenceUnits} /></Select></Field>
        <Field label="Cada"><Input type="number" name="recurrence_every" min={1} max={365} step={1} defaultValue={task?.recurrence_every ?? ''} placeholder="1" /></Field>
      </div>
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="task-description" className="text-sm font-medium">Descripción</label>
          <Button type="button" size="sm" variant="ghost" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Editar descripción' : 'Vista previa'}</Button>
        </div>
        <TextArea id="task-description" name="plain_text" className="min-h-28" hidden={preview} maxLength={20000} value={description} placeholder="Añade contexto, enlaces o una lista…" onChange={(event) => setDescription(event.target.value)} />
        {preview && <div className="min-h-24 rounded-md border border-border px-3 py-2 text-sm wrap-break-word [&_a]:text-primary [&_li]:ml-4 [&_ol]:list-decimal [&_ul]:list-disc [&_pre]:overflow-auto">
          <Markdown skipHtml disallowedElements={['img']}>{description || 'Sin descripción.'}</Markdown>
        </div>}
      </div>
    </FormDialog>
  )
}
