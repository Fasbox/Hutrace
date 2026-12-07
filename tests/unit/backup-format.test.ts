import { describe, expect, it } from 'vitest'
import { buildManifest, fileEntryPath, planFileBatches, safeEntryName, sha256Hex } from '../../src/features/backup/backup-format'

describe('formato de respaldo', () => {
  it('agrupa archivos sin superar el límite del lote', () => {
    const batches = planFileBatches([{ size_bytes: 40 }, { size_bytes: 40 }, { size_bytes: 40 }, { size_bytes: 10 }], 100)
    expect(batches.map((batch) => batch.map((file) => file.size_bytes))).toEqual([[40, 40], [40, 10]])
  })

  it('mantiene en su propio lote un archivo mayor que el límite', () => {
    expect(planFileBatches([{ size_bytes: 500 }, { size_bytes: 5 }], 100)).toHaveLength(2)
    expect(planFileBatches([], 100)).toEqual([])
  })

  it('sanea nombres de entrada ZIP', () => {
    expect(safeEntryName('../../etc/passwd')).toBe('__.._etc_passwd')
    expect(safeEntryName('..oculto.txt')).toBe('_oculto.txt')
    expect(safeEntryName('')).toBe('archivo')
    expect(fileEntryPath({ id: 'abc', original_name: 'a/b.pdf' })).toBe('files/abc/a_b.pdf')
  })

  it('calcula SHA-256 y arma un manifiesto versionado', async () => {
    expect(await sha256Hex(new TextEncoder().encode('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(buildManifest('data', '2026-12-07T00:00:00Z', { tasks: 2 }, [])).toMatchObject({ format: 'hutrace-backup', version: 1, kind: 'data' })
  })
})
