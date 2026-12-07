import { Archive, Download } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { exportData, exportFiles } from './backup-export'
import { restoreBackup } from './backup-restore'

export function BackupPanel() {
  const [busy, setBusy] = useState<'data' | 'files' | 'restore' | null>(null)
  const [progress, setProgress] = useState('')
  const stamp = () => new Date().toISOString().slice(0, 10)

  async function run(kind: 'data' | 'files') {
    setBusy(kind)
    setProgress('')
    try {
      if (kind === 'data') {
        const counts = await exportData(stamp())
        toast.success('Exportación lista: ' + Object.values(counts).reduce((sum, count) => sum + count, 0) + ' registros.')
      } else {
        const total = await exportFiles(stamp(), (done, count) => setProgress(done + ' de ' + count + ' archivos'))
        toast.success(total ? 'Exportación lista: ' + total + ' archivos.' : 'No hay archivos para exportar.')
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No pudimos completar la exportación.')
    } finally {
      setBusy(null)
    }
  }

  async function restore(files: FileList | null) {
    if (!files?.length) return
    if (!window.confirm('Se restaurará el respaldo en este espacio, que debe estar vacío. ¿Continuar?')) return
    setBusy('restore')
    try {
      const result = await restoreBackup(Array.from(files), setProgress)
      toast.success('Restauración lista: ' + (result.counts['projects'] ?? 0) + ' proyectos, ' + (result.counts['tasks'] ?? 0) + ' tareas, ' + result.uploaded + ' archivos.' +
        (result.missing ? ' Faltan ' + result.missing + ' archivos por subir: vuelve a restaurar con sus lotes.' : ''))
      setProgress('')
      setTimeout(() => window.location.reload(), 1500)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No pudimos completar la restauración.')
      setProgress('')
    } finally {
      setBusy(null)
    }
  }

  return <div className="border-t border-border pt-4">
    <h2 className="font-medium">Respaldo</h2>
    <p className="mb-3 text-sm text-muted-foreground">Descarga tus datos en JSON versionado con manifiesto y huellas SHA-256. Los archivos se exportan por lotes de hasta 64 MiB y se verifican al descargarlos.</p>
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" disabled={busy !== null} onClick={() => void run('data')}><Download className="size-4" />{busy === 'data' ? 'Exportando…' : 'Exportar datos'}</Button>
      <Button variant="outline" disabled={busy !== null} onClick={() => void run('files')}><Archive className="size-4" />{busy === 'files' ? 'Exportando…' : 'Exportar archivos'}</Button>
    </div>
 <div className="mt-3 grid gap-1">
      <label htmlFor="restore-backup" className="text-sm font-medium">Restaurar respaldo</label>
      <input id="restore-backup" type="file" accept=".zip,application/zip" multiple disabled={busy !== null} className="text-sm"
        onChange={(event) => { void restore(event.target.files); event.target.value = '' }} />
      <p className="text-xs text-muted-foreground">Selecciona el ZIP de datos y, si quieres recuperar los originales, todos los ZIP de archivos. Solo funciona en un espacio vacío.</p>
    </div>
    <p role="status" className="mt-2 min-h-5 text-sm text-muted-foreground">{progress}</p>
  </div>
}
