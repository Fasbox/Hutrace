import { ArrowLeft, Copy, FileText, FolderInput, Pencil, Pin, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { lazy, Suspense, useCallback, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { Empty, Field, FormDialog, Input, LoadFailure, PageHeader, Select } from '@/features/workspace/components'
import { projectsQuery } from '@/features/workspace/repository'
import { useChange } from '@/features/workspace/use-change'
import { createDocument, documentQuery, documentsQuery, duplicateDocument, moveDocument, setDocumentTrash, updateDocument, type DocumentEntry } from './documents-repository'

const Editor = lazy(() => import('./document-editor'))
const keys = ['documents', 'document', 'project-files']
const spanish = new Intl.Collator('es', { sensitivity: 'base' })

function sorted(a: DocumentEntry, b: DocumentEntry) {
  return Number(b.is_pinned) - Number(a.is_pinned) || a.position - b.position || spanish.compare(a.title, b.title)
}

export default function DocumentsPage() {
  return <><PageHeader title="Documentos" /><DocumentsWorkspace /></>
}

function Tree({ pages, active, location }: { pages: DocumentEntry[]; active: string | null; location: (id: string) => string }) {
  const ids = new Set(pages.map((page) => page.id))
  const groups = new Map<string | null, DocumentEntry[]>()
  for (const page of pages) {
    const parent = page.parent_id && ids.has(page.parent_id) ? page.parent_id : null
    const siblings = groups.get(parent) ?? []
    siblings.push(page)
    groups.set(parent, siblings)
  }
  function branch(parent: string | null, depth: number, ancestors: Set<string>) {
    const children = groups.get(parent)?.filter((page) => !ancestors.has(page.id)).sort(sorted)
    if (!children?.length) return null
    return <ul className="grid gap-0.5">{children.map((page) => <li key={page.id}>
      <Link to={location(page.id)} aria-current={active === page.id ? 'page' : undefined}
        className={'flex min-h-10 min-w-0 items-center gap-2 rounded-md py-2 pr-2 text-sm hover:bg-muted ' + (active === page.id ? 'bg-accent font-medium text-accent-foreground' : '')}
        style={{ paddingInlineStart: 8 + 12 * Math.min(depth, 8) }}>
        <FileText className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 wrap-anywhere">{page.title}</span>
        {page.is_pinned && <Pin className="size-3 shrink-0 text-primary" aria-label="Fijado" />}
      </Link>
      {branch(page.id, depth + 1, new Set([...ancestors, page.id]))}
    </li>)}</ul>
  }
  return branch(null, 0, new Set())
}

type Action = { kind: 'create'; parent?: DocumentEntry } | { kind: 'rename'; page: DocumentEntry } | { kind: 'move'; page: DocumentEntry }

export function DocumentsWorkspace({ projectId, readOnly = false }: { projectId?: string; readOnly?: boolean }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const active = params.get('doc')
  const trash = params.get('vista') === 'papelera'
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState<Action>()
  const [savedPage, setSavedPage] = useState<string>()
  const documents = useQuery(documentsQuery)
  const projects = useQuery(projectsQuery)
  const change = useChange()
  const pages = documents.data ?? []
  const selected = pages.find((page) => page.id === active && (!projectId || page.project_id === projectId) && (trash === Boolean(page.deleted_at)))
  const parent = selected?.parent_id ? pages.find((page) => page.id === selected.parent_id) : undefined
  const project = selected?.project_id ? projects.data?.find((item) => item.id === selected.project_id) : undefined
  const locked = readOnly || Boolean(selected?.deleted_at || project?.archived_at || project?.deleted_at) || Boolean(selected?.project_id && !project)
  const onSaveState = useCallback((saved: boolean) => setSavedPage(saved && active ? active : undefined), [active])
  const actionsBlocked = change.busy || savedPage !== active
  const filter = search.trim().toLocaleLowerCase()
  const scope = pages.filter((page) => (!projectId || page.project_id === projectId) && Boolean(page.deleted_at) === trash && page.title.toLocaleLowerCase().includes(filter))

  function location(id?: string, inTrash = trash) {
    const target = new URLSearchParams()
    if (projectId) target.set('panel', 'documentos')
    if (inTrash) target.set('vista', 'papelera')
    if (id) target.set('doc', id)
    const query = target.toString()
    return projectId ? '/proyectos/' + projectId + '?' + query : '/documentos' + (query ? '?' + query : '')
  }

  if (documents.isPending || projects.isPending) return <RouteSkeleton />
  if (documents.isError || projects.isError) return <LoadFailure retry={() => { void documents.refetch(); void projects.refetch() }} />

  return (
    <div className="grid min-w-0 gap-5 md:grid-cols-[minmax(11rem,16rem)_minmax(0,1fr)]">
      <aside className={'min-w-0 content-start gap-3 rounded-lg border border-border bg-card p-3 ' + (selected ? 'hidden md:grid' : 'grid')}>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Vistas de documentos">
          <Button asChild size="sm" variant={trash ? 'ghost' : 'secondary'}><Link to={location(undefined, false)}>Páginas</Link></Button>
          <Button asChild size="sm" variant={trash ? 'secondary' : 'ghost'}><Link to={location(undefined, true)}>Papelera</Link></Button>
        </div>
        {!trash && !readOnly && <Button onClick={() => setDialog({ kind: 'create' })}><Plus className="size-4" />Nuevo documento</Button>}
        <Input type="search" aria-label="Buscar documentos" placeholder="Buscar documentos…" value={search} onChange={(event) => setSearch(event.target.value)} />
        {scope.length ? <Tree pages={scope} active={active} location={location} /> : <p className="py-2 text-sm text-muted-foreground">
          {search ? 'Sin coincidencias.' : trash ? 'La papelera está vacía.' : 'Aún no hay documentos.'}
        </p>}
      </aside>
      {selected ? <article className="grid min-w-0 content-start gap-3">
        <Link to={location()} className="inline-flex items-center gap-2 text-sm text-primary md:hidden"><ArrowLeft className="size-4" />Volver a documentos</Link>
        <header className="grid min-w-0 gap-2">
          {parent && <Link to={location(parent.id, Boolean(parent.deleted_at))} className="text-sm text-muted-foreground hover:text-foreground">{parent.title}</Link>}
          <h2 className="wrap-anywhere text-2xl font-semibold tracking-tight">{selected.title}</h2>
          {!locked && <div className="flex flex-wrap items-center gap-1">
            <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'create', parent: selected })}><Plus className="size-4" />Nueva subpágina</Button>
            <Button size="icon" variant="ghost" aria-label="Renombrar documento" onClick={() => setDialog({ kind: 'rename', page: selected })}><Pencil className="size-4" /></Button>
            <Button size="icon" variant="ghost" aria-label="Fijar documento" aria-pressed={selected.is_pinned} disabled={change.busy} onClick={() => change.act(() => updateDocument(selected.id, { is_pinned: !selected.is_pinned }), keys)}>
              <Pin className={'size-4 ' + (selected.is_pinned ? 'fill-current text-primary' : '')} />
            </Button>
            <Button size="icon" variant="ghost" aria-label="Duplicar documento" disabled={actionsBlocked} onClick={() => {
              void change.run(() => duplicateDocument(selected.id), keys).then((id) => { if (typeof id === 'string') void navigate(location(id)) }).catch(() => undefined)
            }}><Copy className="size-4" /></Button>
            <Button size="icon" variant="ghost" aria-label="Mover documento" disabled={actionsBlocked} onClick={() => setDialog({ kind: 'move', page: selected })}><FolderInput className="size-4" /></Button>
            <Button size="icon" variant="ghost" aria-label="Enviar documento a la papelera" disabled={actionsBlocked} onClick={() => {
              if (window.confirm('¿Enviar este documento y sus subpáginas a la papelera?')) {
                void change.run(() => setDocumentTrash(selected.id, true), keys).then(() => navigate(location(undefined, false))).catch(() => undefined)
              }
            }}><Trash2 className="size-4 text-destructive" /></Button>
          </div>}
          {selected.deleted_at && !readOnly && <Button size="sm" variant="outline" className="justify-self-start" disabled={change.busy} onClick={() => {
            void change.run(() => setDocumentTrash(selected.id, false), keys).then(() => navigate(location(selected.id, false))).catch(() => undefined)
          }}><RotateCcw className="size-4" />Restaurar documento</Button>}
        </header>
        <OpenDocument key={selected.id + ':' + (selected.project_id ?? '')} page={selected} pages={pages} readOnly={locked} onSaveState={onSaveState} />
      </article> : <div className="hidden md:block"><Empty title={active ? 'El documento no está disponible en esta vista' : 'Selecciona un documento'} /></div>}
      {dialog && <DocumentDialog dialog={dialog} pages={pages} projects={projects.data} onClose={() => setDialog(undefined)} onSave={async (title, destination, ancestor) => {
        if (dialog.kind === 'create') {
          const id = await change.run(() => createDocument(title, dialog.parent?.project_id ?? projectId ?? null, dialog.parent?.id ?? null), keys)
          if (typeof id === 'string') void navigate(location(id, false))
        } else if (dialog.kind === 'rename') {
          await change.run(() => updateDocument(dialog.page.id, { title }), keys)
        } else {
          await change.run(() => moveDocument(dialog.page.id, destination, ancestor), keys)
          if (projectId && projectId !== destination) void navigate('/documentos?doc=' + dialog.page.id)
        }
      }} />}
    </div>
  )
}

function OpenDocument({ page, pages, readOnly, onSaveState }: { page: DocumentEntry; pages: DocumentEntry[]; readOnly: boolean; onSaveState: (saved: boolean) => void }) {
  const document = useQuery(documentQuery(page.id))
  if (document.isPending) return <RouteSkeleton />
  if (document.isError) return <LoadFailure retry={() => void document.refetch()} />
  return <Suspense fallback={<RouteSkeleton />}><Editor record={document.data} pages={pages} readOnly={readOnly} onSaveState={onSaveState} /></Suspense>
}

function DocumentDialog({ dialog, pages, projects, onClose, onSave }: {
  dialog: Action; pages: DocumentEntry[]; projects: { id: string; name: string; archived_at: string | null; deleted_at: string | null }[];
  onClose: () => void; onSave: (title: string, project: string | null, parent: string | null) => Promise<void>;
}) {
  const editing = dialog.kind === 'create' ? undefined : dialog.page
  const [project, setProject] = useState(editing?.project_id ?? '')
  const [parent, setParent] = useState(editing?.parent_id ?? '')
  const descendants = new Set<string>()
  if (editing) {
    const stack = [editing.id]
    while (stack.length) {
      const id = stack.pop()!
      if (descendants.has(id)) continue
      descendants.add(id)
      stack.push(...pages.filter((page) => page.parent_id === id).map((page) => page.id))
    }
  }
  const candidates = pages.filter((page) => !page.deleted_at && (page.project_id ?? '') === project && !descendants.has(page.id)).sort(sorted)
  return <FormDialog title={dialog.kind === 'move' ? 'Mover documento' : dialog.kind === 'rename' ? 'Renombrar documento' : dialog.parent ? 'Nueva subpágina' : 'Nuevo documento'}
    onClose={onClose} onSave={async (form) => {
      const raw = new FormData(form).get('title')
      const title = typeof raw === 'string' ? raw.trim() : ''
      if (dialog.kind !== 'move' && !title) throw new Error('Escribe un título.')
      await onSave(title, project || null, parent || null)
    }}>
    {dialog.kind === 'move' ? <>
      <Field label="Proyecto"><Select value={project} onChange={(event) => { setProject(event.target.value); setParent('') }}>
        <option value="">Sin proyecto</option>
        {projects.filter((item) => !item.archived_at && !item.deleted_at).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </Select></Field>
      <Field label="Ubicación"><Select value={parent} onChange={(event) => setParent(event.target.value)}>
        <option value="">Página principal</option>
        {candidates.map((page) => <option key={page.id} value={page.id}>{page.title}</option>)}
      </Select></Field>
    </> : <Field label="Título"><Input name="title" maxLength={500} required defaultValue={editing?.title} /></Field>}
  </FormDialog>
}
