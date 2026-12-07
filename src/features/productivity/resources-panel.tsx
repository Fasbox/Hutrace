import { ExternalLink, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { Badge, CreateButton, Empty, Field, FormDialog, Input, LoadFailure, Options, Select, TextArea } from '@/features/workspace/components'
import { labelFor, normalizeSearch } from '@/features/workspace/model'
import { useChange } from '@/features/workspace/use-change'
import { formText, requiredText } from './format'
import { resourcesQuery, saveResource, trashItem, type Resource } from './repository'

const categories = {
  github: 'GitHub', documentation: 'Documentación', drive: 'Google Drive',
  development: 'Desarrollo', testing: 'Pruebas', production: 'Producción', reference: 'Referencia',
}
const secretParameter = /(^|[_-])(secret|token|password|signature|authorization|credential|api[_-]?key)($|[_-])/i

function safeResourceUrl(input: string) {
  try {
    const url = new URL(input)
    const hashKeys = new URLSearchParams(url.hash.slice(1)).keys()
    const sensitive = [...url.searchParams.keys(), ...hashKeys].some((key) => secretParameter.test(key))
    if (/^https?:\/\//i.test(input) && (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password && !sensitive) {
      return url.href
    }
  } catch { /* invalid URL */ }
}

export default function ResourcesPanel({ projectId, readOnly }: { projectId: string; readOnly: boolean }) {
  const resources = useQuery(resourcesQuery(projectId))
  const change = useChange()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [editing, setEditing] = useState<Resource | 'new'>()
  const shown = resources.data?.filter((item) => (!category || item.category === category) &&
    normalizeSearch([item.name, item.description, item.url].join(' ')).includes(normalizeSearch(search))) ?? []

  if (resources.isPending) return <RouteSkeleton />
  if (resources.isError) return <LoadFailure retry={() => void resources.refetch()} />
  return <section className="grid gap-4">
    {!readOnly && <div><CreateButton onClick={() => setEditing('new')}>Nuevo recurso</CreateButton></div>}
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]">
      <Input type="search" aria-label="Buscar recursos" placeholder="Buscar recursos…" value={search} onChange={(event) => setSearch(event.target.value)} />
      <Select aria-label="Categoría de recursos" value={category} onChange={(event) => setCategory(event.target.value)}>
        <option value="">Todas las categorías</option><Options labels={categories} />
      </Select>
    </div>
    {shown.length ? <ul className="divide-y divide-border rounded-lg border border-border bg-card">{shown.map((item) => {
      const url = safeResourceUrl(item.url)
      return <li key={item.id} className="flex flex-wrap items-start gap-2 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 wrap-anywhere font-medium text-primary hover:underline">{item.name}<ExternalLink className="size-3 shrink-0" /></a> :
              <span className="wrap-anywhere">{item.name}</span>}
            <Badge>{labelFor(categories, item.category)}</Badge>
          </div>
          {url && <p className="mt-1 truncate text-xs text-muted-foreground">{new URL(url).hostname}</p>}
          {item.description && <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-sm text-muted-foreground">{item.description}</p>}
        </div>
        {!readOnly && <>
          <Button size="icon" variant="ghost" aria-label={'Editar ' + item.name} onClick={() => setEditing(item)}><Pencil className="size-4" /></Button>
          <Button size="icon" variant="ghost" aria-label={'Enviar a la papelera ' + item.name} disabled={change.busy}
            onClick={() => { if (window.confirm('¿Enviar este recurso a la papelera?')) change.act(() => trashItem('resources', item.id), ['resources']) }}><Trash2 className="size-4 text-destructive" /></Button>
        </>}
      </li>
    })}</ul> : <Empty title={search || category ? 'Sin resultados' : 'Aún no hay recursos en este proyecto'} />}
    {editing && <ResourceDialog item={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)}
      onSave={async (values, id) => { await change.run(() => saveResource({ ...values, project_id: projectId }, id), ['resources']) }} />}
  </section>
}

function ResourceDialog({ item, onClose, onSave }: {
  item: Resource | undefined; onClose: () => void
  onSave: (value: Pick<Resource, 'name' | 'url' | 'category' | 'description'>, id?: string) => Promise<void>
}) {
  return <FormDialog title={item ? 'Editar recurso' : 'Nuevo recurso'} onClose={onClose} onSave={async (form) => {
    const data = new FormData(form)
    const url = safeResourceUrl(formText(data, 'url'))
    if (!url) throw new Error('Escribe un enlace HTTP o HTTPS sin credenciales ni tokens.')
    await onSave({
      name: requiredText(data, 'name', 'Escribe un nombre.'), url, category: formText(data, 'category'),
      description: formText(data, 'description') || null,
    }, item?.id)
  }}>
    <Field label="Nombre"><Input name="name" required maxLength={200} defaultValue={item?.name} /></Field>
    <Field label="Enlace"><Input name="url" type="url" required maxLength={2048} defaultValue={item?.url} placeholder="https://" /></Field>
    <Field label="Categoría"><Select name="category" defaultValue={item?.category ?? 'reference'}><Options labels={categories} /></Select></Field>
    <Field label="Descripción"><TextArea name="description" maxLength={2000} defaultValue={item?.description ?? ''} /></Field>
  </FormDialog>
}
