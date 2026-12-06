import * as Dialog from '@radix-ui/react-dialog'
import { Download, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { downloadFile, readFile, type Attachment } from './files-repository'

const PdfPreview = lazy(() => import('./pdf-preview'))
const imageTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])

export function canPreview(mime: string) {
  return imageTypes.has(mime) || mime === 'application/pdf'
}

export function FilePreview({ file, onClose }: { file: Attachment; onClose: () => void }) {
  const [asset, setAsset] = useState<{ blob: Blob; url?: string }>()
  const [failed, setFailed] = useState(false)
  const isImage = imageTypes.has(file.mime_type)

  useEffect(() => {
    const controller = new AbortController()
    let url: string | undefined
    void readFile(file, controller.signal).then((blob) => {
      if (controller.signal.aborted) return
      if (isImage) url = URL.createObjectURL(blob)
      setAsset({ blob, ...(url ? { url } : {}) })
    }).catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [file, isImage])

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-4xl -translate-x-1/2 -translate-y-1/2 grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-xl border border-border bg-popover">
          <div className="flex min-w-0 items-center gap-2 border-b border-border p-3">
            <Dialog.Title className="min-w-0 flex-1 truncate font-semibold">{file.display_name}</Dialog.Title>
            <Dialog.Description className="sr-only">Vista previa privada.</Dialog.Description>
            <Button size="icon" variant="outline" aria-label="Descargar original" onClick={() => void downloadFile(file).catch(() => toast.error('No pudimos descargar el archivo.'))}><Download className="size-4" /></Button>
            <Dialog.Close asChild><Button size="icon" variant="ghost" aria-label="Cerrar vista previa"><X className="size-4" /></Button></Dialog.Close>
          </div>
          <div className="overflow-auto p-3 text-center">
            {failed && <p role="alert" className="text-sm text-muted-foreground">La vista previa no está disponible.</p>}
            {!failed && !asset && <p role="status" className="text-sm text-muted-foreground">Cargando archivo…</p>}
            {asset?.url && <img src={asset.url} alt={file.display_name} className="mx-auto max-h-[calc(100dvh-7rem)] max-w-full object-contain" />}
            {asset && !isImage && <Suspense fallback={<p className="text-sm text-muted-foreground">Abriendo PDF…</p>}><PdfPreview blob={asset.blob} /></Suspense>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
