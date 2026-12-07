import { strFromU8, unzipSync } from 'fflate'
import { changeFile } from '@/features/files/files-repository'
import { fileStorage } from '@/lib/storage/provider'
import { getSupabaseClient } from '@/lib/supabase/client'
import type { Json } from '@/types/database.generated'
import { backupTables, backupVersion, optionalBackupTables, sha256Hex, type Manifest } from './backup-format'

type Archive = { manifest: Manifest; entries: Record<string, Uint8Array> }
type Row = Record<string, unknown>

async function readArchive(file: File): Promise<Archive> {
  const entries = unzipSync(new Uint8Array(await file.arrayBuffer()))
  const raw = entries['manifest.json']
  if (!raw) throw new Error('«' + file.name + '» no es un respaldo de Hutrace.')
  const manifest = JSON.parse(strFromU8(raw)) as Manifest
  if (manifest.format !== 'hutrace-backup' || manifest.version !== backupVersion) throw new Error('«' + file.name + '» tiene un formato no compatible.')
  for (const entry of manifest.entries) {
    const bytes = entries[entry.path]
    if (!bytes || (await sha256Hex(bytes)) !== entry.sha256) throw new Error('«' + file.name + '» está dañado o incompleto (' + entry.path + ').')
  }
  return { manifest, entries }
}

export type RestoreResult = { counts: Record<string, number>; uploaded: number; missing: number }

export async function restoreBackup(files: File[], progress: (message: string) => void): Promise<RestoreResult> {
  const archives: Archive[] = []
  for (const file of files) {
    progress('Verificando ' + file.name + '…')
    archives.push(await readArchive(file))
  }
  const data = archives.filter((archive) => archive.manifest.kind === 'data')
  if (data.length !== 1 || !data[0]) throw new Error('Selecciona exactamente un archivo de datos de Hutrace.')
  const tables: Record<string, Row[]> = {}
  for (const table of backupTables) {
    const raw = data[0].entries['data/' + table + '.json']
    if (!raw && optionalBackupTables.includes(table)) {
      tables[table] = []
      continue
    }
    if (!raw) throw new Error('Al respaldo le falta la tabla ' + table + '.')
    tables[table] = JSON.parse(strFromU8(raw)) as Row[]
  }

  progress('Restaurando datos…')
  const client = getSupabaseClient()
  const { data: counts, error } = await client.rpc('restore_workspace', { payload: { version: backupVersion, tables } as unknown as Json })
  if (error?.code === '55000') throw new Error('Solo se puede restaurar en un espacio vacío. Este ya tiene datos.')
  if (error || !counts) throw new Error('No pudimos restaurar los datos. No se aplicó ningún cambio.')

  const owner = (await client.auth.getSession()).data.session?.user.id
  if (!owner) throw new Error('Vuelve a iniciar sesión para restaurar los archivos.')
  const meta = new Map((tables['attachments'] ?? []).map((row) => [String(row['id']), row]))
  const pending = new Set([...meta].filter(([, row]) => row['upload_status'] === 'ready').map(([id]) => id))
  let uploaded = 0
  for (const archive of archives.filter((entry) => entry.manifest.kind === 'files')) {
    for (const entry of archive.manifest.entries) {
      const id = entry.path.split('/')[1] ?? ''
      const row = meta.get(id)
      if (!row || !pending.has(id)) continue
      progress('Subiendo archivos (' + (uploaded + 1) + ' de ' + pending.size + ')…')
      const bytes = archive.entries[entry.path]
      if (!bytes) continue
      await fileStorage.upload('users/' + owner + '/' + id, new Blob([bytes.slice().buffer]), String(row['mime_type']))
      const { error: finishError } = await client.rpc('finish_attachment', { file_key: id })
      if (finishError) throw new Error('No pudimos confirmar «' + String(row['display_name']) + '».')
      if (typeof row['deleted_at'] === 'string') await changeFile(id, { deleted_at: row['deleted_at'] })
      pending.delete(id)
      uploaded++
    }
  }
  return { counts: counts as Record<string, number>, uploaded, missing: pending.size }
}
