export const backupVersion = 1
export const backupTables = [
  'clients', 'projects', 'tags', 'project_tags', 'tasks', 'checklist_items', 'task_tags', 'documents', 'document_versions', 'document_tags',
  'task_documents', 'attachments', 'task_attachments', 'document_attachments', 'project_attachments',
  'journal_entries', 'resources', 'events', 'time_entries', 'project_rates', 'finance_entries', 'activity_logs',
] as const
/** Tablas añadidas después de la versión 1: un respaldo anterior puede no incluirlas. */
export const optionalBackupTables: readonly string[] = ['time_entries', 'document_versions', 'project_rates', 'finance_entries']
export type BackupTable = (typeof backupTables)[number]
export type BackupData = Record<BackupTable, Record<string, unknown>[]>

export type BackupFile = { id: string; display_name: string; original_name: string; storage_path: string; size_bytes: number; sha256: string | null }

/** Agrupa archivos en lotes cuyo tamaño total no supera el límite, para no cargar todo el almacenamiento en memoria. */
export function planFileBatches<T extends { size_bytes: number }>(files: T[], limit: number) {
  const batches: T[][] = []
  let current: T[] = []
  let size = 0
  for (const file of files) {
    if (current.length && size + file.size_bytes > limit) {
      batches.push(current)
      current = []
      size = 0
    }
    current.push(file)
    size += file.size_bytes
  }
  if (current.length) batches.push(current)
  return batches
}

/** Nombre seguro para una entrada ZIP: sin rutas, sin caracteres de control y sin puntos iniciales. */
export function safeEntryName(name: string) {
  // eslint-disable-next-line no-control-regex
  const cleaned = name.replace(/[\u0000-\u001f\\:*?"<>|/]+/g, '_').replace(/^\.+/, '_').trim()
  return (cleaned || 'archivo').slice(0, 120)
}

export function fileEntryPath(file: Pick<BackupFile, 'id' | 'original_name'>) {
  return 'files/' + file.id + '/' + safeEntryName(file.original_name)
}

export async function sha256Hex(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest('SHA-256', bytes.slice().buffer)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export type Manifest = {
  format: 'hutrace-backup'
  version: number
  exportedAt: string
  kind: 'data' | 'files'
  counts: Record<string, number>
  entries: { path: string; sha256: string; bytes: number }[]
}

export function buildManifest(kind: Manifest['kind'], exportedAt: string, counts: Record<string, number>, entries: Manifest['entries']): Manifest {
  return { format: 'hutrace-backup', version: backupVersion, exportedAt, kind, counts, entries }
}
