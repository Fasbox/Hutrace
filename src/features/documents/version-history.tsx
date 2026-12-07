import * as Dialog from '@radix-ui/react-dialog'
import { History, X } from 'lucide-react'
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/auth-context'
import { activityTime } from '@/features/productivity/format'
import { Empty, LoadFailure } from '@/features/workspace/components'
import { documentVersionsQuery, restoreDocumentVersion } from './documents-repository'

export function VersionHistory({ documentId, title, disabled, onRestored }: { documentId: string; title: string; disabled: boolean; onRestored: () => void }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const versions = useQuery({ ...documentVersionsQuery(documentId), enabled: open })
  const cache = useQueryClient()
  const { user } = useAuth()

  async function restore(id: string) {
    if (!window.confirm('Se restaurará el contenido de esta versión. El estado actual quedará guardado en el historial. ¿Continuar?')) return
    setBusy(true)
    try {
      await restoreDocumentVersion(id)
      if (user) localStorage.removeItem('projecthub:draft:' + user.id + ':' + documentId)
      cache.removeQueries({ queryKey: ['document', documentId] })
      await Promise.all([cache.invalidateQueries({ queryKey: ['document-versions', documentId] }), cache.invalidateQueries({ queryKey: ['documents'] })])
      toast.success('Versión restaurada.')
      setOpen(false)
      onRestored()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No pudimos restaurar la versión.')
    } finally {
      setBusy(false)
    }
  }

  return <Dialog.Root open={open} onOpenChange={setOpen}>
    <Dialog.Trigger asChild><Button size="icon" variant="ghost" aria-label="Historial de versiones" disabled={disabled}><History className="size-4" /></Button></Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
      <Dialog.Content onInteractOutside={(event) => event.preventDefault()} className="fixed left-1/2 top-[8%] z-50 grid max-h-[84vh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-xl border border-border bg-popover shadow-2xl focus:outline-none">
        <div className="flex items-start justify-between gap-3 border-b border-border p-4">
          <div className="min-w-0">
            <Dialog.Title className="font-semibold">Historial de versiones</Dialog.Title>
            <Dialog.Description className="wrap-anywhere text-sm text-muted-foreground">{title}. Se guarda una versión cada 10 minutos de edición, hasta 50.</Dialog.Description>
          </div>
          <Dialog.Close className="rounded p-1 text-muted-foreground hover:bg-muted" aria-label="Cerrar"><X className="size-4" /></Dialog.Close>
        </div>
        <div className="overflow-y-auto p-4">
          {versions.isPending && <p className="text-sm text-muted-foreground">Cargando…</p>}
          {versions.isError && <LoadFailure retry={() => void versions.refetch()} />}
          {versions.isSuccess && (versions.data.length === 0 ? <Empty title="Aún no hay versiones" detail="Aparecerán cuando sigas editando este documento." /> :
            <ul className="divide-y divide-border rounded-lg border border-border">
              {versions.data.map((version) => <li key={version.id} className="flex flex-wrap items-start gap-3 px-3 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{activityTime.format(new Date(version.created_at))}</p>
                  <p className="line-clamp-3 wrap-anywhere text-muted-foreground">{version.plain_text || 'Sin texto'}</p>
                </div>
                <Button size="sm" variant="outline" disabled={busy} aria-label={'Restaurar la versión del ' + activityTime.format(new Date(version.created_at))} onClick={() => void restore(version.id)}>Restaurar</Button>
              </li>)}
            </ul>)}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
