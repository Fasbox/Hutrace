import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readDraft, RevisionConflict, RevisionSave } from '@/features/documents/revision-save'

const key = 'projecthub:draft:owner:page'

describe('Autoguardado de documentos', () => {
  beforeEach(() => { vi.useFakeTimers(); localStorage.clear() })
  afterEach(() => { vi.useRealTimers() })

  it('agrupa ediciones y encadena cada guardado con la revisión anterior', async () => {
    let release: (revision: number) => void = () => { throw new Error('Guardado no iniciado') }
    const first = new Promise<number>((resolve) => { release = resolve })
    const send = vi.fn().mockReturnValueOnce(first).mockResolvedValueOnce(3)
    const save = new RevisionSave(key, 1, [], send)
    save.change([])
    expect(save.getStatus()).toBe('saved')
    save.change(['A'])
    save.change(['AB'])
    expect(readDraft(key)?.content).toEqual(['AB'])
    await vi.advanceTimersByTimeAsync(1499)
    expect(send).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(send).toHaveBeenCalledWith(1, ['AB'])
    save.change(['ABC'])
    await vi.advanceTimersByTimeAsync(1500)
    expect(send).toHaveBeenCalledTimes(1)
    release(2)
    await vi.advanceTimersByTimeAsync(1500)
    expect(send).toHaveBeenLastCalledWith(2, ['ABC'])
    expect(save.getStatus()).toBe('saved')
    expect(readDraft(key)).toBeUndefined()
  })

  it('recupera el borrador de la página y conserva los cambios si cambió la revisión', async () => {
    const send = vi.fn().mockRejectedValueOnce(new RevisionConflict()).mockResolvedValueOnce(7)
    const initial = new RevisionSave(key, 3, [], send)
    initial.change(['Mi borrador'])
    vi.clearAllTimers()
    const recovered = new RevisionSave(key, 6, ['Versión guardada'], send)
    expect(recovered.getStatus()).toBe('draft')
    expect(new RevisionSave('projecthub:draft:other:page', 6, [], send).getStatus()).toBe('saved')
    recovered.resumeDraft()
    await vi.advanceTimersByTimeAsync(1500)
    expect(send).toHaveBeenCalledWith(3, ['Mi borrador'])
    expect(recovered.getStatus()).toBe('conflict')
    expect(readDraft(key)?.content).toEqual(['Mi borrador'])
    recovered.rebase(6)
    await vi.advanceTimersByTimeAsync(0)
    expect(send).toHaveBeenLastCalledWith(6, ['Mi borrador'])
    expect(recovered.getStatus()).toBe('saved')
  })

  it('mantiene el borrador cuando falla la conexión y permite reintentar', async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValueOnce(5)
    const save = new RevisionSave(key, 4, [], send)
    save.change(['Pendiente'])
    await vi.advanceTimersByTimeAsync(1500)
    expect(save.getStatus()).toBe('error')
    expect(readDraft(key)?.content).toEqual(['Pendiente'])
    await save.flush()
    expect(send).toHaveBeenLastCalledWith(4, ['Pendiente'])
    expect(save.getStatus()).toBe('saved')
  })
})
