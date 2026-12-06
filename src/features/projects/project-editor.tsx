import { useQuery } from '@tanstack/react-query'
import { useRef } from 'react'
import { Field, FormDialog, Input, Options, Select, TextArea } from '@/features/workspace/components'
import { priority, projectForm, projectStatus, readForm, type Project } from '@/features/workspace/model'
import { clientsQuery, projectLinksQuery, saveProject } from '@/features/workspace/repository'
import { TagEditor } from '@/features/workspace/tag-editor'
import { useChange } from '@/features/workspace/use-change'

export function ProjectEditor({ project, onClose, onCreated }: {
  project?: Project; onClose: () => void; onCreated?: (id: string) => void
}) {
  const clients = useQuery(clientsQuery)
  const links = useQuery({ ...projectLinksQuery, enabled: Boolean(project) })
  const change = useChange()
  const createdId = useRef<string | undefined>(undefined)

  return (
    <FormDialog title={project ? 'Editar proyecto' : 'Nuevo proyecto'} onClose={() => {
      if (createdId.current && onCreated) onCreated(createdId.current)
      else onClose()
    }} onSave={async (form) => {
      const id = await change.run(() => saveProject(readForm(projectForm, form), project), ['projects'])
      if (typeof id === 'string' && !project) createdId.current = id
    }} details={project && links.isSuccess && <TagEditor kind="project" id={project.id} selected={links.data.filter((link) => link.project_id === project.id).map((link) => link.tag_id)} />}>
      <Field label="Nombre"><Input name="name" defaultValue={project?.name} required maxLength={200} /></Field>
      <Field label="Descripción"><TextArea name="description" defaultValue={project?.description ?? ''} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Cliente">
          <Select name="client_id" defaultValue={project?.client_id ?? ''}>
            <option value="">Sin cliente</option>
            {project?.client_id && !clients.data?.some((client) => client.id === project.client_id) && <option value={project.client_id}>Cliente asociado</option>}
            {clients.data?.filter((client) => !client.archived_at || client.id === project?.client_id).map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Color"><Input name="color" type="color" defaultValue={project?.color ?? '#315ecf'} /></Field>
          <Field label="Icono"><Input name="icon" placeholder="Ej. ✦" maxLength={12} defaultValue={project?.icon ?? ''} /></Field>
        </div>
        <Field label="Estado"><Select name="status" defaultValue={project?.status ?? 'planned'}><Options labels={projectStatus} /></Select></Field>
        <Field label="Prioridad"><Select name="priority" defaultValue={project?.priority ?? 'medium'}><Options labels={priority} /></Select></Field>
        <Field label="Fecha de inicio"><Input name="start_date" type="date" defaultValue={project?.start_date ?? ''} /></Field>
        <Field label="Fecha de entrega"><Input name="estimated_end_date" type="date" defaultValue={project?.estimated_end_date ?? ''} /></Field>
      </div>
      <details className="rounded-md border border-border px-3 py-2">
        <summary className="cursor-pointer text-sm font-medium">Objetivos, alcance y entregables</summary>
        <div className="mt-3 grid gap-3">
          <Field label="Objetivos"><TextArea name="objectives" defaultValue={project?.objectives ?? ''} /></Field>
          <Field label="Alcance"><TextArea name="scope" defaultValue={project?.scope ?? ''} /></Field>
          <Field label="Entregables"><TextArea name="deliverables" defaultValue={project?.deliverables ?? ''} /></Field>
        </div>
      </details>
    </FormDialog>
  )
}
