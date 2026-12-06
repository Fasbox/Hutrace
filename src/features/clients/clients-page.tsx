import { Archive, Pencil, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { Badge, CreateButton, Empty, Field, FormDialog, Input, LoadFailure, Options, PageHeader, Select, TextArea } from '@/features/workspace/components'
import { clientForm, clientStatus, normalizeSearch, readForm, type Client } from '@/features/workspace/model'
import { archiveClient, clientsQuery, projectsQuery, saveClient } from '@/features/workspace/repository'
import { useChange } from '@/features/workspace/use-change'

export default function ClientsPage() {
  const clients = useQuery(clientsQuery)
  const projects = useQuery(projectsQuery)
  const update = useChange()
  const [search, setSearch] = useState('')
  const [archive, setArchive] = useState(false)
  const [editing, setEditing] = useState<Client>()
  const [params, setParams] = useSearchParams()
  const create = params.has('nuevo')
  const listed = clients.data?.filter((client) => Boolean(client.archived_at) === archive &&
    normalizeSearch([client.name, client.contact_name, client.email].join(' ')).includes(normalizeSearch(search))) ?? []

  function close() {
    setEditing(undefined)
    if (create) setParams({}, { replace: true })
  }

  return (
    <div>
      <PageHeader title="Clientes" detail="Contactos y proyectos de cada cliente." action={<CreateButton onClick={() => setParams({ nuevo: '1' })}>Nuevo cliente</CreateButton>} />
      <div className="mb-5 flex flex-wrap gap-2">
        <Input className="sm:max-w-xs" aria-label="Buscar clientes" placeholder="Buscar clientes…" value={search} onChange={(event) => setSearch(event.target.value)} />
        <Button type="button" variant={archive ? 'secondary' : 'outline'} aria-pressed={archive} onClick={() => setArchive(!archive)}><Archive className="size-4" />Archivados</Button>
      </div>
      {clients.isPending && <RouteSkeleton />}
      {clients.isError && <LoadFailure retry={() => void clients.refetch()} />}
      {clients.isSuccess && listed.length === 0 && <Empty title={archive ? 'Sin clientes archivados' : search ? 'No encontramos clientes' : 'Agrega tu primer cliente'} detail={!archive && !search ? 'Podrás asociarlo a los proyectos que gestiones.' : undefined} />}
      {listed.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {listed.map((client) => (
            <li key={client.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <button type="button" className="break-all text-left font-medium hover:underline" onClick={() => setEditing(client)}>{client.name}</button>
                <p className="break-all text-sm text-muted-foreground">{[client.contact_name, client.email].filter(Boolean).join(' · ')}</p>
              </div>
              {projects.isSuccess && <Badge>{projects.data.filter((project) => project.client_id === client.id && !project.deleted_at).length} proyectos</Badge>}
              <Button type="button" variant="ghost" size="icon" aria-label={`Editar ${client.name}`} onClick={() => setEditing(client)}><Pencil className="size-4" /></Button>
              <Button type="button" variant="ghost" size="icon" disabled={update.busy} aria-label={archive ? `Restaurar ${client.name}` : `Archivar ${client.name}`} onClick={() => update.act(() => archiveClient(client.id, !archive), ['clients'])}>
                {archive ? <RotateCcw className="size-4" /> : <Archive className="size-4" />}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {(create || editing) && (
        <FormDialog key={editing?.id ?? 'create'} title={editing ? 'Editar cliente' : 'Nuevo cliente'} onClose={close} onSave={async (form) => {
          const values = readForm(clientForm, form)
          await update.run(() => saveClient(values, editing?.id, Boolean(editing?.archived_at)), ['clients'])
        }} details={editing && (
          <section className="border-t border-border px-5 py-4">
            <h3 className="text-sm font-semibold">Proyectos asociados</h3>
            <ul className="mt-2 grid gap-2 text-sm">
              {projects.data?.filter((project) => project.client_id === editing.id && !project.deleted_at).map((project) => (
                <li key={project.id}><Link to={`/proyectos/${project.id}`} className="text-primary hover:underline">{project.name}</Link></li>
              ))}
              {!projects.data?.some((project) => project.client_id === editing.id && !project.deleted_at) && <li className="text-muted-foreground">Sin proyectos asociados.</li>}
            </ul>
          </section>
        )}>
          <Field label="Nombre"><Input name="name" defaultValue={editing?.name} required maxLength={200} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Contacto"><Input name="contact_name" defaultValue={editing?.contact_name ?? ''} /></Field>
            {editing?.archived_at ? <input type="hidden" name="status" value="active" /> : <Field label="Estado"><Select name="status" defaultValue={editing?.status === 'inactive' ? 'inactive' : 'active'}><Options labels={clientStatus} /></Select></Field>}
            <Field label="Correo"><Input name="email" type="email" defaultValue={editing?.email ?? ''} /></Field>
            <Field label="Teléfono"><Input name="phone" type="tel" defaultValue={editing?.phone ?? ''} /></Field>
          </div>
          <Field label="Sitio web"><Input name="website" type="url" placeholder="https://" defaultValue={editing?.website ?? ''} /></Field>
          <Field label="Notas"><TextArea name="notes" defaultValue={editing?.notes ?? ''} /></Field>
        </FormDialog>
      )}
    </div>
  )
}
