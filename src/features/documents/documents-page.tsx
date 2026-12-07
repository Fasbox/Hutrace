import { ArrowLeft, Copy, FileText, FolderInput, Pencil, Pin, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { lazy, Suspense, useCallback, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { Empty, Field, FormDialog, Input, LoadFailure, PageHeader, Select } from '@/features/workspace/components'
import { projectsQuery, tasksQuery } from '@/features/workspace/repository'
import { normalizeSearch } from '@/features/workspace/model'
import { useChange } from '@/features/workspace/use-change'
import { VersionHistory } from './version-history'
import { searchQuery } from '@/features/productivity/repository'
import { useDebounced } from '@/features/productivity/use-debounced'
import { createDocument, documentHref, documentQuery, documentsQuery, duplicateDocument, linkNote, moveDocument, convertNote, setDocumentTrash, updateDocument, type DocumentEntry, type DocumentKind } from './documents-repository'

const Editor = lazy(() => import('./document-editor'))
const keys = ['documents', 'document', 'project-files']
const spanish = new Intl.Collator('es', { sensitivity: 'base' })

function sorted(a: DocumentEntry, b: DocumentEntry) {
  return Number(b.is_pinned) - Number(a.is_pinned) || a.position - b.position || spanish.compare(a.title, b.title)
}

export default function DocumentsPage() {
  return <><PageHeader title="Documentos" /><DocumentsWorkspace /></>
}

export function NotesPage() {
  return <><PageHeader title="Notas rápidas" /><DocumentsWorkspace kind="note" /></>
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

export function DocumentsWorkspace({ projectId, readOnly = false, kind = 'document' }: { projectId?: string; readOnly?: boolean; kind?: DocumentKind }) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const active = params.get('doc')
  const trash = params.get('vista') === 'papelera'
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState<Action>()
  const [reloadKey, setReloadKey] = useState(0)
  const [noteAction, setNoteAction] = useState<'convert' | 'link'>()
  const created = useRef(false)
  const [savedPage, setSavedPage] = useState<string>()
  const documents = useQuery(documentsQuery)
  const projects = useQuery(projectsQuery)
  const tasks = useQuery({ ...tasksQuery, enabled: noteAction === 'link' })
  const change = useChange()
  const note = kind === 'note'
  const term = normalizeSearch(search)
  const debouncedTerm = useDebounced(term)
  const matches = useQuery(searchQuery(note && !trash && term === debouncedTerm ? term : '', false, 'note'))
  const matchedIds = new Set(matches.data?.map((item) => item.id))
  const pages = (documents.data ?? []).filter((page) => page.document_type === kind)
  const selected = pages.find((page) => page.id === active && (!projectId || page.project_id === projectId) && (trash === Boolean(page.deleted_at)))
  const parent = selected?.parent_id ? pages.find((page) => page.id === selected.parent_id) : undefined
  const project = selected?.project_id ? projects.data?.find((item) => item.id === selected.project_id) : undefined
  const locked = readOnly || Boolean(selected?.deleted_at || project?.archived_at || project?.deleted_at) || Boolean(selected?.project_id && !project)
  const onSaveState = useCallback((saved: boolean) => setSavedPage(saved && active ? active : undefined), [active])
  const actionsBlocked = change.busy || savedPage !== active
  const scope = pages.filter((page) => (!projectId || page.project_id === projectId) && Boolean(page.deleted_at) === trash &&
    (normalizeSearch(page.title).includes(term) || matchedIds.has(page.id)))
  const singular = note ? 'nota' : 'documento'
  const plural = note ? 'notas' : 'documentos'
  const creating = params.has('nuevo') && !trash && !readOnly
  const activeDialog: Action | undefined = dialog ?? (creating ? { kind: 'create' } : undefined)

  function location(id?: string, inTrash = trash) {
    const target = new URLSearchParams()
    if (projectId) target.set('panel', 'documentos')
    if (inTrash) target.set('vista', 'papelera')
    if (id) target.set('doc', id)
    const query = target.toString()
    return projectId ? '/proyectos/' + projectId + '?' + query : '/' + plural + (query ? '?' + query : '')
  }

  function closeDialog() {
    setDialog(undefined)
    if (created.current) { created.current = false; return }
    if (creating) {
      const next = new URLSearchParams(params)
      next.delete('nuevo')
      setParams(next, { replace: true })
    }
  }

  if (documents.isPending || projects.isPending) return <RouteSkeleton />
  if (documents.isError || projects.isError) return <LoadFailure retry={() => { void documents.refetch(); void projects.refetch() }} />

  return (
    <div className="grid min-w-0 gap-5 md:grid-cols-[minmax(11rem,16rem)_minmax(0,1fr)]">
      <aside className={'min-w-0 content-start gap-3 rounded-lg border border-border bg-card p-3 ' + (selected ? 'hidden md:grid' : 'grid')}>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Vistas de documentos">
          <Button asChild size="sm" variant={trash ? 'ghost' : 'secondary'}><Link to={location(undefined, false)}>{note ? 'Notas' : 'Páginas'}</Link></Button>
          <Button asChild size="sm" variant={trash ? 'secondary' : 'ghost'}><Link to={location(undefined, true)}>Papelera</Link></Button>
        </div>
        {!trash && !readOnly && <Button onClick={() => setDialog({ kind: 'create' })}><Plus className="size-4" />{note ? 'Nueva nota' : 'Nuevo documento'}</Button>}
        <Input type="search" aria-label={'Buscar ' + plural} placeholder={'Buscar ' + plural + '…'} value={search} onChange={(event) => setSearch(event.target.value)} />
        {matches.fetchStatus === 'fetching' && <p role="status" className="text-sm text-muted-foreground">Buscando contenido…</p>}
        {matches.isError && <LoadFailure retry={() => void matches.refetch()} />}
        {scope.length ? <Tree pages={scope} active={active} location={location} /> : <p className="py-2 text-sm text-muted-foreground">
          {search ? 'Sin coincidencias.' : trash ? 'La papelera está vacía.' : 'Aún no hay ' + plural + '.'}
        </p>}
      </aside>
      {selected ? <article className="grid min-w-0 content-start gap-3">
        <Link to={location()} className="inline-flex items-center gap-2 text-sm text-primary md:hidden"><ArrowLeft className="size-4" />Volver a {plural}</Link>
        <header className="grid min-w-0 gap-2">
          {parent && <Link to={location(parent.id, Boolean(parent.deleted_at))} className="text-sm text-muted-foreground hover:text-foreground">{parent.title}</Link>}
          <h2 className="wrap-anywhere text-2xl font-semibold tracking-tight">{selected.title}</h2>
          {note && project && <Link className="text-sm text-primary hover:underline" to={'/proyectos/' + project.id}>{project.name}</Link>}
          {!locked && <div className="flex flex-wrap items-center gap-1">
            {!note && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'create', parent: selected })}><Plus className="size-4" />Nueva subpágina</Button>}
            {note && <><Button size="sm" variant="outline" disabled={actionsBlocked} onClick={() => setNoteAction('convert')}>Convertir nota</Button>
              <Button size="sm" variant="outline" disabled={change.busy} onClick={() => setNoteAction('link')}>Vincular a tarea</Button></>}
            <Button size="icon" variant="ghost" aria-label={'Renombrar ' + singular} onClick={() => setDialog({ kind: 'rename', page: selected })}><Pencil className="size-4" /></Button>
            <Button size="icon" variant="ghost" aria-label={'Fijar ' + singular} aria-pressed={selected.is_pinned} disabled={change.busy} onClick={() => change.act(() => updateDocument(selected.id, { is_pinned: !selected.is_pinned }), keys)}>
              <Pin className={'size-4 ' + (selected.is_pinned ? 'fill-current text-primary' : '')} />
            </Button>
            {!note && <Button size="icon" variant="ghost" aria-label="Duplicar documento" disabled={actionsBlocked} onClick={() => {
              void change.run(() => duplicateDocument(selected.id), keys).then((id) => { if (typeof id === 'string') void navigate(location(id)) }).catch(() => undefined)
            }}><Copy className="size-4" /></Button>}
            <VersionHistory documentId={selected.id} title={selected.title} disabled={actionsBlocked} onRestored={() => setReloadKey((value) => value + 1)} />
            <Button size="icon" variant="ghost" aria-label={note ? 'Asignar proyecto' : 'Mover documento'} disabled={actionsBlocked} onClick={() => setDialog({ kind: 'move', page: selected })}><FolderInput className="size-4" /></Button>
            <Button size="icon" variant="ghost" aria-label={'Enviar ' + singular + ' a la papelera'} disabled={actionsBlocked} onClick={() => {
              if (window.confirm(note ? '¿Enviar esta nota a la papelera?' : '¿Enviar este documento y sus subpáginas a la papelera?')) {
                void change.run(() => setDocumentTrash(selected.id, true), keys).then(() => navigate(location(undefined, false))).catch(() => undefined)
              }
            }}><Trash2 className="size-4 text-destructive" /></Button>
          </div>}
          {selected.deleted_at && !readOnly && <Button size="sm" variant="outline" className="justify-self-start" disabled={change.busy} onClick={() => {
            void change.run(() => setDocumentTrash(selected.id, false), keys).then(() => navigate(location(selected.id, false))).catch(() => undefined)
          }}><RotateCcw className="size-4" />Restaurar {singular}</Button>}
        </header>
        <OpenDocument key={selected.id + ':' + (selected.project_id ?? '') + ':' + reloadKey} page={selected} pages={documents.data} readOnly={locked} onSaveState={onSaveState} />
      </article> : <div className="hidden md:block"><Empty title={active ? 'El elemento no está disponible en esta vista' : note ? 'Selecciona una nota' : 'Selecciona un documento'} /></div>}
      {activeDialog && <DocumentDialog kind={kind} dialog={activeDialog} pages={pages} projects={projects.data} onClose={closeDialog} onSave={async (title, destination, ancestor) => {
        if (activeDialog.kind === 'create') {
          const id = await change.run(() => createDocument(title, activeDialog.parent?.project_id ?? projectId ?? null, activeDialog.parent?.id ?? null, kind), keys)
          if (typeof id === 'string') {
            created.current = true
            void navigate(location(id, false), { replace: creating })
          }
        } else if (activeDialog.kind === 'rename') {
          await change.run(() => updateDocument(activeDialog.page.id, { title }), keys)
        } else {
          await change.run(() => moveDocument(activeDialog.page.id, destination, ancestor), keys)
          if (projectId && projectId !== destination) void navigate(documentHref(activeDialog.page))
        }
      }} />}
      {noteAction && selected && <FormDialog title={noteAction === 'convert' ? 'Convertir nota' : 'Vincular nota a tarea'} onClose={() => setNoteAction(undefined)}
        onSave={async (form) => {
          const values = new FormData(form)
          if (noteAction === 'link') {
            const task = values.get('task')
            if (typeof task !== 'string' || !task) throw new Error('Selecciona una tarea.')
            await change.run(() => linkNote(selected.id, task), ['task-documents'])
            return
          }
          const destination = values.get('project')
          if (typeof destination !== 'string' || !destination) throw new Error('Selecciona un proyecto.')
          const makeTask = values.get('target') === 'task'
          const id = await change.run(() => convertNote(selected.id, destination, makeTask), [...keys, 'tasks', 'task-documents'])
          if (typeof id === 'string') void navigate(makeTask ? '/tareas?tarea=' + id : '/proyectos/' + destination + '?panel=documentos&doc=' + id)
        }}>
        {noteAction === 'link' ? <Field label="Tarea"><Select name="task" required disabled={!tasks.isSuccess}>
          <option value="">{tasks.isError ? 'No pudimos cargar las tareas' : tasks.isPending ? 'Cargando…' : 'Seleccionar tarea'}</option>
          {tasks.data?.filter((task) => projects.data.some((item) => item.id === task.project_id && !item.archived_at && !item.deleted_at))
            .map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
        </Select></Field> : <>
          <Field label="Convertir en"><Select name="target"><option value="task">Tarea</option><option value="document">Documento</option></Select></Field>
          <Field label="Proyecto"><Select name="project" required defaultValue={selected.project_id ?? ''}>
            <option value="">Seleccionar proyecto</option>
            {projects.data.filter((item) => !item.archived_at && !item.deleted_at).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select></Field>
        </>}
      </FormDialog>}
    </div>
  )
}

function OpenDocument({ page, pages, readOnly, onSaveState }: { page: DocumentEntry; pages: DocumentEntry[]; readOnly: boolean; onSaveState: (saved: boolean) => void }) {
  const document = useQuery(documentQuery(page.id))
  if (document.isPending) return <RouteSkeleton />
  if (document.isError) return <LoadFailure retry={() => void document.refetch()} />
  return <Suspense fallback={<RouteSkeleton />}><Editor record={document.data} pages={pages} readOnly={readOnly} onSaveState={onSaveState} /></Suspense>
}

function DocumentDialog({ kind, dialog, pages, projects, onClose, onSave }: {
  kind: DocumentKind; dialog: Action; pages: DocumentEntry[]; projects: { id: string; name: string; archived_at: string | null; deleted_at: string | null }[];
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
  const title = kind === 'note' ? dialog.kind === 'move' ? 'Asignar proyecto' : dialog.kind === 'rename' ? 'Renombrar nota' : 'Nueva nota'
    : dialog.kind === 'move' ? 'Mover documento' : dialog.kind === 'rename' ? 'Renombrar documento' : dialog.parent ? 'Nueva subpágina' : 'Nuevo documento'
  return <FormDialog title={title}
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
      {kind === 'document' && <Field label="Ubicación"><Select value={parent} onChange={(event) => setParent(event.target.value)}>
        <option value="">Página principal</option>
        {candidates.map((page) => <option key={page.id} value={page.id}>{page.title}</option>)}
      </Select></Field>}
    </> : <Field label="Título"><Input name="title" maxLength={500} required defaultValue={editing?.title} /></Field>}
  </FormDialog>
}
