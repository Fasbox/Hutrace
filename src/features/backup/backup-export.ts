import { strToU8, zipSync } from 'fflate'
import { allRows } from '@/features/workspace/repository'
import { fileStorage } from '@/lib/storage/provider'
import { getSupabaseClient } from '@/lib/supabase/client'
import { backupTables, buildManifest, fileEntryPath, planFileBatches, sha256Hex, type BackupData, type BackupFile, type BackupTable } from './backup-format'

const batchLimit = 64 * 1024 * 1024

function save(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([bytes.slice().buffer], { type: 'application/zip' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

const linkKeys: Partial<Record<BackupTable, string[]>> = {
  project_tags: ['project_id', 'tag_id'], task_tags: ['task_id', 'tag_id'], document_tags: ['document_id', 'tag_id'],
  task_documents: ['task_id', 'document_id'], task_attachments: ['task_id', 'attachment_id'],
  document_attachments: ['document_id', 'attachment_id'], project_attachments: ['project_id', 'attachment_id'], project_rates: ['project_id'],
}

export async function loadBackupData() {
  const data = {} as BackupData
  for (const table of backupTables) {
    const keys = linkKeys[table] ?? ['id']
    data[table] = await allRows<Record<string, unknown>>((from, to) => {
      let query = getSupabaseClient().from(table).select()
      for (const key of keys) query = query.order(key)
      return query.range(from, to)
    })
  }
  return data
}

export async function exportData(stamp: string) {
  const data = await loadBackupData()
  const files: Record<string, Uint8Array> = {}
  const entries = []
  for (const table of backupTables) {
    const bytes = strToU8(JSON.stringify(data[table], null, 2))
    const path = 'data/' + table + '.json'
    files[path] = bytes
    entries.push({ path, sha256: await sha256Hex(bytes), bytes: bytes.length })
  }
  const counts = Object.fromEntries(backupTables.map((table) => [table, data[table].length]))
  files['manifest.json'] = strToU8(JSON.stringify(buildManifest('data', new Date().toISOString(), counts, entries), null, 2))
  save(zipSync(files, { level: 6 }), 'hutrace-datos-' + stamp + '.zip')
  return counts
}

export async function exportFiles(stamp: string, progress: (done: number, total: number) => void) {
  const { data, error } = await getSupabaseClient().from('attachments')
    .select('id,display_name,original_name,storage_path,size_bytes,sha256').eq('upload_status', 'ready').order('created_at').order('id')
  if (error) throw new Error('No pudimos listar los archivos.')
  const files = data as BackupFile[]
  const batches = planFileBatches(files, batchLimit)
  let done = 0
  for (const [index, batch] of batches.entries()) {
    const entries = []
    const zip: Record<string, Uint8Array> = {}
    for (const file of batch) {
      const bytes = new Uint8Array(await (await fileStorage.download(file.storage_path)).arrayBuffer())
      const hash = await sha256Hex(bytes)
      if (file.sha256 && file.sha256 !== hash) throw new Error('La integridad de «' + file.display_name + '» no coincide. Se canceló la exportación.')
      const path = fileEntryPath(file)
      zip[path] = bytes
      entries.push({ path, sha256: hash, bytes: bytes.length })
      progress(++done, files.length)
    }
    zip['manifest.json'] = strToU8(JSON.stringify(buildManifest('files', new Date().toISOString(), { files: batch.length }, entries), null, 2))
    save(zipSync(zip, { level: 0 }), 'hutrace-archivos-' + stamp + '-' + String(index + 1).padStart(3, '0') + '.zip')
  }
  return files.length
}
