import { useEffect, useRef, useState } from 'react'
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { Button } from '@/components/ui/button'

GlobalWorkerOptions.workerSrc = workerUrl

export default function PdfPreview({ blob }: { blob: Blob }) {
  const [document, setDocument] = useState<PDFDocumentProxy>()
  const [error, setError] = useState(false)
  const [page, setPage] = useState(1)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let active = true
    let loading: ReturnType<typeof getDocument> | undefined
    void blob.arrayBuffer().then((buffer) => {
      if (!active) return
      loading = getDocument({ data: buffer, useSystemFonts: true })
      return loading.promise.then((pdf) => { if (active) setDocument(pdf) })
    }).catch(() => { if (active) setError(true) })
    return () => { active = false; void loading?.destroy().catch(() => undefined) }
  }, [blob])

  useEffect(() => {
    if (!document || !canvas.current) return
    let active = true
    let render: ReturnType<Awaited<ReturnType<PDFDocumentProxy['getPage']>>['render']> | undefined
    const target = canvas.current
    void document.getPage(page).then((pdfPage) => {
      if (!active) return
      const base = pdfPage.getViewport({ scale: 1 })
      const viewport = pdfPage.getViewport({ scale: Math.min(1.6, 1200 / Math.max(base.width, base.height)) })
      target.width = Math.ceil(viewport.width)
      target.height = Math.ceil(viewport.height)
      render = pdfPage.render({ canvas: target, viewport })
      return render.promise
    }).catch(() => { if (active) setError(true) })
    return () => { active = false; render?.cancel() }
  }, [document, page])

  if (error) return <p role="alert" className="text-sm text-muted-foreground">No pudimos mostrar el PDF. Puedes descargar el original.</p>
  if (!document) return <p role="status" className="text-sm text-muted-foreground">Abriendo PDF…</p>
  return (
    <div className="grid justify-items-center gap-3 overflow-auto">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
        <span aria-live="polite" className="text-sm">Página {page} de {document.numPages}</span>
        <Button variant="outline" size="sm" disabled={page >= document.numPages} onClick={() => setPage(page + 1)}>Siguiente</Button>
      </div>
      <canvas ref={canvas} aria-label={'Vista de la página ' + page} className="block h-auto max-w-full rounded border border-border bg-white" />
    </div>
  )
}
