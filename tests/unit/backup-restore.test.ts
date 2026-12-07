import { strToU8, zipSync } from 'fflate'
import { describe, expect, it, vi } from 'vitest'
import { buildManifest, sha256Hex } from '../../src/features/backup/backup-format'

vi.mock('../../src/lib/supabase/client', () => ({ getSupabaseClient: () => { throw new Error('No debe llegar a la red.') } }))
const { restoreBackup } = await import('../../src/features/backup/backup-restore')

function archive(entries: Record<string, Uint8Array>, manifest?: unknown) {
  const files = { ...entries, ...(manifest ? { 'manifest.json': strToU8(JSON.stringify(manifest)) } : {}) }
  const bytes = zipSync(files)
  return new File([bytes.slice().buffer], 'respaldo.zip', { type: 'application/zip' })
}

describe('restauración de respaldos', () => {
  it('rechaza un ZIP sin manifiesto', async () => {
    await expect(restoreBackup([archive({ 'a.txt': strToU8('hola') })], () => undefined)).rejects.toThrow('no es un respaldo de Hutrace')
  })

  it('rechaza un formato o versión desconocidos', async () => {
    const manifest = { ...buildManifest('data', 'now', {}, []), version: 99 }
    await expect(restoreBackup([archive({}, manifest)], () => undefined)).rejects.toThrow('formato no compatible')
  })

  it('detecta entradas alteradas antes de tocar la base de datos', async () => {
    const manifest = buildManifest('data', 'now', {}, [{ path: 'data/clients.json', sha256: await sha256Hex(strToU8('[]')), bytes: 2 }])
    await expect(restoreBackup([archive({ 'data/clients.json': strToU8('[{"alterado":true}]') }, manifest)], () => undefined)).rejects.toThrow('dañado o incompleto')
  })

  it('exige un único archivo de datos', async () => {
    const manifest = buildManifest('files', 'now', {}, [])
    await expect(restoreBackup([archive({}, manifest)], () => undefined)).rejects.toThrow('exactamente un archivo de datos')
  })
})
