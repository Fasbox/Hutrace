import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Input, Select } from './components'
import { createTag, setTag, tagsQuery } from './repository'
import { useChange } from './use-change'

export function TagEditor({ kind, id, selected }: { kind: 'task' | 'project'; id: string; selected: string[] }) {
  const tags = useQuery(tagsQuery)
  const change = useChange()
  const [name, setName] = useState('')
  const [tag, setTagId] = useState('')
  const keys = ['tags', kind === 'task' ? 'task-tags' : 'project-tags']

  function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) return
    void change.run(async () => {
      const created = await createTag(name)
      if (created) await setTag(kind, id, created, true)
    }, keys).then(() => setName('')).catch(() => undefined)
  }

  return (
    <section className="grid gap-3 border-t border-border px-5 py-4">
      <h3 className="text-sm font-semibold">Etiquetas</h3>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {tags.data?.filter((entry) => selected.includes(entry.id)).map((entry) => (
          <Badge key={entry.id}>
            <span className="break-all">{entry.name}</span>
            <button type="button" className="ml-1 inline-flex size-5 items-center justify-center rounded hover:bg-border" disabled={change.busy} aria-label={`Quitar etiqueta ${entry.name}`} onClick={() => change.act(() => setTag(kind, id, entry.id, false), keys)}><X className="size-3" /></button>
          </Badge>
        ))}
      </div>
      {tags.data?.some((entry) => !selected.includes(entry.id)) && (
        <div className="flex gap-2">
          <Select aria-label="Etiqueta existente" value={tag} onChange={(event) => setTagId(event.target.value)}>
            <option value="">Elegir etiqueta</option>
            {tags.data.filter((entry) => !selected.includes(entry.id)).map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </Select>
          <Button type="button" variant="outline" disabled={!tag || change.busy} onClick={() => {
            void change.run(() => setTag(kind, id, tag, true), keys).then(() => setTagId('')).catch(() => undefined)
          }}>Añadir</Button>
        </div>
      )}
      <form className="flex gap-2" onSubmit={onCreate}>
        <Input aria-label="Nueva etiqueta" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Nueva etiqueta" />
        <Button type="submit" size="icon" variant="outline" aria-label="Crear etiqueta" disabled={!name.trim() || change.busy}><Plus className="size-4" /></Button>
      </form>
    </section>
  )
}
