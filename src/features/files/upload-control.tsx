import { Upload, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { acceptFiles } from '@/lib/storage/file-rules'
import { uploadAttachment, type Attachment } from './files-repository'

export function UploadControl({ project, folder, uploaded, drop = false }: {
  project?: string | undefined; folder?: string | undefined; uploaded?: (file: Attachment) => Promise<void>; drop?: boolean
}) {
  const inputId = useId()
  const input = useRef<HTMLInputElement>(null)
  const controller = useRef<AbortController | undefined>(undefined)
  const [current, setCurrent] = useState('')
  const [hover, setHover] = useState(false)
  const cache = useQueryClient()

  useEffect(() => () => controller.current?.abort(), [])

  async function upload(files: File[]) {
    if (controller.current || !files.length) return
    const run = new AbortController()
    controller.current = run
    try {
      for (const file of files) {
        if (run.signal.aborted) break
        setCurrent(file.name)
        try {
          const saved = await uploadAttachment(file, { project, folder, signal: run.signal })
          if (!run.signal.aborted) await uploaded?.(saved)
          if (!run.signal.aborted) toast.success('Archivo disponible.')
        } catch (failure) {
          if (!run.signal.aborted) toast.error(failure instanceof Error ? failure.message : 'No pudimos subir el archivo.')
        }
      }
    } finally {
      controller.current = undefined
      setCurrent('')
      await Promise.all(['files', 'project-files', 'storage-usage', 'task-attachments', 'activity', 'workspace-search'].map((key) => cache.invalidateQueries({ queryKey: [key] })))
    }
  }

  return (
    <div className={cn('grid gap-2', drop && 'rounded-lg border border-dashed border-border p-4', hover && 'border-primary bg-primary/5')}
      onDragOver={drop ? (event) => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); setHover(true) } } : undefined}
      onDragLeave={drop ? (event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHover(false) } : undefined}
      onDrop={drop ? (event) => {
        event.preventDefault()
        setHover(false)
        void upload(Array.from(event.dataTransfer.files))
      } : undefined}>
      <input id={inputId} ref={input} type="file" aria-label="Seleccionar archivos" className="sr-only" tabIndex={-1} accept={acceptFiles} multiple
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? [])
          event.currentTarget.value = ''
          void upload(files)
        }} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant={drop ? 'default' : 'outline'} disabled={Boolean(current)} onClick={() => input.current?.click()}><Upload className="size-4" />Subir archivos</Button>
        {drop && !current && <p className="text-sm text-muted-foreground">También puedes arrastrarlos aquí. Hasta 20 MiB por archivo.</p>}
        {current && <>
          <p className="min-w-0 max-w-full truncate text-sm text-muted-foreground" role="status">Subiendo {current}…</p>
          <Button variant="ghost" type="button" onClick={() => controller.current?.abort()}><X className="size-4" />Cancelar cargas</Button>
        </>}
      </div>
    </div>
  )
}
