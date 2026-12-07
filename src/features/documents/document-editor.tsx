import { filterSuggestionItems, insertOrUpdateBlockForSlashMenu } from '@blocknote/core'
import { SuggestionMenu, SyntaxHighlightingExtension } from '@blocknote/core/extensions'
import { es } from '@blocknote/core/locales'
import { BlockNoteView } from '@blocknote/mantine'
import { FilePanel, FilePanelController, getDefaultReactSlashMenuItems, SuggestionMenuController, UploadTab, useCreateBlockNote, type FilePanelProps } from '@blocknote/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Info, Link2, Paperclip, Plus, Redo2, Undo2 } from 'lucide-react'
import { Component, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Empty, Field, FormDialog, LoadFailure, Select } from '@/features/workspace/components'
import { filesQuery, getAttachment, readFile, uploadAttachment } from '@/features/files/files-repository'
import { useTheme } from '@/features/settings/theme-context'
import { attachmentId, fileReference, isPreviewImage } from '@/lib/storage/file-rules'
import type { Json } from '@/types/database.generated'
import { documentHref, getDocument, saveRevision, type DocumentEntry, type DocumentRecord } from './documents-repository'
import { schema, toEditorBlocks } from './editor-schema'
import { RevisionSave } from './revision-save'
import '@blocknote/mantine/style.css'

const statusLabel = {
  saved: 'Guardado', pending: 'Cambios pendientes', saving: 'Guardando…',
  error: 'No se pudo guardar', conflict: 'Hay otra versión guardada', draft: 'Hay un borrador en este dispositivo',
}
const highlight = SyntaxHighlightingExtension({ createHighlighter: async () => (await import('./editor-highlighter')).createHighlighter() })
const mediaKeys = ['files', 'project-files', 'storage-usage']
const unavailableMedia = 'data:,'
const unsupportedBlocks = new Set([es.slash_menu.audio.title, es.slash_menu.video.title])

class EditorFiles {
  readonly items = new Map<string, Promise<string>>()
  readonly requests = new AbortController()
  private disposal: ReturnType<typeof setTimeout> | undefined

  resume() {
    clearTimeout(this.disposal)
  }

  close() {
    this.disposal = setTimeout(() => {
      this.requests.abort()
      this.items.forEach((asset) => { void asset.then((url) => { if (url.startsWith('blob:')) URL.revokeObjectURL(url) }) })
      this.items.clear()
    }, 0)
  }
}

function PrivateFilePanel({ blockId }: FilePanelProps) {
  const [loading, setLoading] = useState(false)
  const tab = 'Subir archivo'
  return <div>
    <FilePanel blockId={blockId} defaultOpenTab={tab} tabs={[{ name: tab, tabPanel: <UploadTab blockId={blockId} setLoading={setLoading} /> }]} />
    {loading && <p role="status" className="rounded-b-md bg-popover px-2 py-1 text-sm text-muted-foreground">Subiendo archivo…</p>}
  </div>
}

class EditorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed ? <Empty title="No pudimos abrir este documento" detail="Vuelve a abrirlo para intentarlo de nuevo." /> : this.props.children
  }
}

function jsonContent(content: unknown) {
  return toEditorBlocks(content as Json) as unknown as Json
}

function storedLink(href: string) {
  return /^(https?:\/\/|mailto:)/i.test(href) || /^\/(documentos|notas)\?doc=[a-f0-9-]{36}$/.test(href)
}

function systemDark() { return window.matchMedia('(prefers-color-scheme: dark)').matches }
function subscribeTheme(listener: () => void) {
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

type EditorProps = { record: DocumentRecord; pages: DocumentEntry[]; readOnly: boolean; onSaveState: (saved: boolean) => void }

export default function DocumentEditor(props: EditorProps) {
  return props.record.schema_version === 1 ? <EditorBoundary><Editor {...props} /></EditorBoundary> :
    <Empty title="Este documento se creó con una versión más reciente de Hutrace." />
}

function Editor({ record, pages, readOnly, onSaveState }: EditorProps) {
  const cache = useQueryClient()
  const { theme } = useTheme()
  const prefersDark = useSyncExternalStore(subscribeTheme, systemDark)
  const [linking, setLinking] = useState(false)
  const [attaching, setAttaching] = useState(false)
  const files = useQuery({ ...filesQuery, enabled: attaching })
  const [checking, setChecking] = useState(false)
  const [latest, setLatest] = useState<DocumentRecord>()
  const [outline, setOutline] = useState<{ id: string; text: string; level: number }[]>([])
  const [resources] = useState(() => new EditorFiles())
  const [save] = useState(() => new RevisionSave(
    'projecthub:draft:' + record.user_id + ':' + record.id, record.revision, jsonContent(record.content),
    async (revision, content) => {
      const current = await saveRevision(record.id, revision, content)
      cache.setQueryData<DocumentRecord>(['document', record.id], (entry) => entry && entry.revision < current ? { ...entry, revision: current, content: content as NonNullable<Json> } : entry)
      void Promise.all(['project-files', 'documents', 'activity', 'workspace-search'].map((key) => cache.invalidateQueries({ queryKey: [key] })))
      return current
    },
  ))
  const status = useSyncExternalStore(save.subscribe, save.getStatus)
  const blocked = status === 'draft' || readOnly
  const editor = useCreateBlockNote({
    schema,
    dictionary: es,
    extensions: [highlight],
    initialContent: toEditorBlocks(record.content),
    domAttributes: { editor: { 'aria-label': 'Contenido del documento' } },
    links: { isValidLink: storedLink },
    uploadFile: async (file) => {
      try {
        const attachment = await uploadAttachment(file, { project: record.project_id ?? undefined, signal: resources.requests.signal })
        return fileReference(attachment.id)
      } catch (error) {
        if (!resources.requests.signal.aborted) toast.error(error instanceof Error ? error.message : 'No pudimos adjuntar el archivo.')
        throw error
      } finally {
        await Promise.all(mediaKeys.map((key) => cache.invalidateQueries({ queryKey: [key] })))
      }
    },
    resolveFileUrl: (reference) => {
      const id = attachmentId(reference)
      if (!id) return Promise.resolve(unavailableMedia)
      const existing = resources.items.get(id)
      if (existing) return existing
      const signal = resources.requests.signal
      const result = getAttachment(id, signal).then((file) => readFile(file, signal)).then((blob) => {
        signal.throwIfAborted()
        return URL.createObjectURL(blob)
      }).catch(() => {
        if (resources.items.get(id) === result) resources.items.delete(id)
        return unavailableMedia
      })
      resources.items.set(id, result)
      return result
    },
  }, [])

  useEffect(() => {
    resources.resume()
    const flush = () => { if (save.getStatus() === 'pending') void save.flush() }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
      resources.close()
    }
  }, [resources, save])

  useEffect(() => { onSaveState(status === 'saved') }, [onSaveState, status])

  function currentOutline() {
    const items: typeof outline = []
    editor.forEachBlock((block) => {
      if (block.type === 'heading') {
        const text = block.content.map((piece) => piece.type === 'text' ? piece.text : piece.content.map((part) => part.text).join('')).join('').trim()
        if (text) items.push({ id: block.id, text, level: block.props.level })
      }
      return true
    })
    return items
  }

  async function compare() {
    setChecking(true)
    try { setLatest(await getDocument(record.id)) }
    catch { toast.error('No pudimos consultar la versión guardada.') }
    finally { setChecking(false) }
  }

  function openSaved() {
    const selected = latest ?? record
    try {
      editor.replaceBlocks(editor.document, toEditorBlocks(selected.content))
      save.useSaved(selected.revision, jsonContent(editor.document))
      cache.setQueryData(['document', selected.id], selected)
      setLatest(undefined)
    } catch { toast.error('No pudimos abrir la versión guardada.') }
  }

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!blocked && <div className="flex flex-wrap gap-1">
          <Button type="button" variant="outline" size="sm" onClick={() => {
            editor.focus()
            editor.getExtension(SuggestionMenu)?.openSuggestionMenu('/', { ignoreQueryLength: true })
          }}><Plus className="size-4" />Insertar bloque</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setLinking(true)}><Link2 className="size-4" />Enlazar documento</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setAttaching(true)}><Paperclip className="size-4" />Adjuntar de la biblioteca</Button>
          <Button type="button" variant="ghost" size="icon" aria-label="Deshacer" onClick={() => { editor.undo(); editor.focus() }}><Undo2 className="size-4" /></Button>
          <Button type="button" variant="ghost" size="icon" aria-label="Rehacer" onClick={() => { editor.redo(); editor.focus() }}><Redo2 className="size-4" /></Button>
        </div>}
        <span className="text-sm text-muted-foreground" role="status">{readOnly ? 'Solo lectura' : statusLabel[status]}</span>
      </div>
      {!readOnly && status === 'draft' && <div className="flex flex-wrap gap-2 rounded-md border border-border p-3">
        <Button size="sm" variant="outline" onClick={() => {
          const draft = save.getDraft()
          if (!draft) return
          try {
            editor.replaceBlocks(editor.document, toEditorBlocks(draft))
            save.resumeDraft()
            save.change(jsonContent(editor.document))
          } catch { toast.error('No pudimos abrir el borrador.') }
        }}>Recuperar borrador</Button>
        <Button size="sm" variant="ghost" onClick={() => { if (window.confirm('¿Descartar el borrador de este dispositivo?')) openSaved() }}>Descartar borrador</Button>
      </div>}
      {!readOnly && status === 'error' && <Button className="justify-self-start" size="sm" variant="outline" onClick={() => void save.flush()}>Reintentar guardado</Button>}
      {!readOnly && status === 'conflict' && <div className="grid gap-2 rounded-md border border-border p-3 text-sm">
        <p>El documento cambió mientras editabas. Tu borrador sigue disponible en este dispositivo.</p>
        {!latest ? <Button className="justify-self-start" size="sm" variant="outline" disabled={checking} onClick={() => void compare()}>Consultar versión guardada</Button> :
          <><p className="max-h-28 overflow-auto whitespace-pre-wrap wrap-anywhere text-muted-foreground">{latest.plain_text || 'La versión guardada está vacía.'}</p>
            <div className="flex flex-wrap gap-2">
              {!latest.deleted_at && <Button size="sm" variant="outline" onClick={() => { if (window.confirm('¿Guardar tu borrador como versión del documento?')) { save.rebase(latest.revision); setLatest(undefined) } }}>Guardar mi borrador</Button>}
              <Button size="sm" variant="ghost" onClick={() => { if (window.confirm('¿Descartar tu borrador y abrir la versión guardada?')) openSaved() }}>Usar versión guardada</Button>
            </div>
          </>}
      </div>}
      <details className="rounded-md border border-border px-3 py-2 text-sm" onToggle={(event) => { if (event.currentTarget.open) setOutline(currentOutline()) }}>
        <summary className="cursor-pointer">Contenido</summary>
        {outline.length ? <ul className="mt-2 grid gap-1">{outline.map((heading) => <li key={heading.id} style={{ paddingInlineStart: (heading.level - 1) * 10 }}>
          <button type="button" className="text-left text-primary hover:underline" onClick={() => {
            editor.setTextCursorPosition(heading.id)
            document.querySelector('[data-id="' + CSS.escape(heading.id) + '"]')?.scrollIntoView({ block: 'nearest' })
          }}>{heading.text}</button>
        </li>)}</ul> : <p className="mt-2 text-muted-foreground">Los encabezados aparecen aquí.</p>}
      </details>
      <div className="min-w-0 rounded-lg border border-border bg-card py-3 [&_.bn-editor]:min-h-64 [&_.bn-editor]:px-8 [&_.bn-editor]:wrap-anywhere sm:[&_.bn-editor]:px-14">
        <BlockNoteView className="document-block-note" editor={editor} theme={theme === 'dark' || (theme === 'system' && prefersDark) ? 'dark' : 'light'}
          editable={!blocked} slashMenu={false} filePanel={false} onChange={() => {
            if (!readOnly) save.change(jsonContent(editor.document))
            setOutline(currentOutline())
          }}>
          <SuggestionMenuController triggerCharacter="/" getItems={(query) => Promise.resolve(filterSuggestionItems([
            ...getDefaultReactSlashMenuItems(editor).filter((item) => !unsupportedBlocks.has(item.title)),
            { title: 'Aviso', subtext: 'Destaca información', group: 'Bloques', aliases: ['callout', 'aviso', 'destacar'], icon: <Info size={18} />,
              onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, { type: 'callout' }) },
          ], query))} />
          {!blocked && <FilePanelController filePanel={PrivateFilePanel} />}
        </BlockNoteView>
      </div>
      {linking && <FormDialog title="Enlazar documento" onClose={() => setLinking(false)} onSave={(form) => {
        const target = pages.find((page) => page.id === new FormData(form).get('page'))
        if (!target) throw new Error('Selecciona un documento.')
        const at = editor.getTextCursorPosition().block
        editor.insertBlocks([{ type: 'paragraph', content: [{ type: 'link', href: documentHref(target),
          content: [{ type: 'text', text: target.title, styles: {} }] }] }], at, 'after')
        return Promise.resolve()
      }}>
        <Field label="Documento"><Select name="page" required><option value="">Seleccionar</option>
          {pages.filter((page) => page.id !== record.id && !page.deleted_at).map((page) => <option key={page.id} value={page.id}>{page.title}</option>)}
        </Select></Field>
      </FormDialog>}
      {attaching && <FormDialog title="Adjuntar de la biblioteca" onClose={() => setAttaching(false)} onSave={(form) => {
        const fileId = new FormData(form).get('file')
        const file = files.data?.find((item) => item.id === fileId && !item.deleted_at && item.upload_status === 'ready')
        if (!file) throw new Error('Selecciona un archivo disponible.')
        const at = editor.getTextCursorPosition().block
        editor.insertBlocks([{ type: isPreviewImage(file.mime_type) ? 'image' : 'file', props: {
          url: fileReference(file.id), name: file.display_name,
        } }], at, 'after')
        return Promise.resolve()
      }}>
        {files.isError ? <LoadFailure retry={() => void files.refetch()} /> : <Field label="Archivo">
          <Select name="file" required disabled={files.isPending}>
            <option value="">{files.isPending ? 'Cargando archivos…' : 'Seleccionar archivo'}</option>
            {files.data?.filter((item) => !item.deleted_at && item.upload_status === 'ready').map((item) => <option key={item.id} value={item.id}>{item.display_name}</option>)}
          </Select>
        </Field>}
      </FormDialog>}
    </div>
  )
}
