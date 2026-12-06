import type { Json } from '@/types/database.generated'

export class RevisionConflict extends Error {}
export type SaveStatus = 'saved' | 'pending' | 'saving' | 'error' | 'conflict' | 'draft'
type Draft = { revision: number; content: Json; version: string }

export function readDraft(key: string): Draft | undefined {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return undefined
    const draft = JSON.parse(raw) as Partial<Draft>
    if (typeof draft.revision === 'number' && Number.isSafeInteger(draft.revision)
      && typeof draft.version === 'string' && Array.isArray(draft.content)) return draft as Draft
  } catch { /* storage is optional */ }
}

export class RevisionSave {
  private readonly key: string
  private readonly send: (revision: number, content: Json) => Promise<number>
  private readonly delay: number
  private revision: number
  private baseline: string
  private pending: Draft | undefined
  private timer: ReturnType<typeof setTimeout> | undefined
  private inFlight = false
  private status: SaveStatus
  private readonly listeners = new Set<() => void>()

  constructor(
    key: string,
    revision: number,
    content: Json,
    send: (revision: number, content: Json) => Promise<number>,
    delay = 1500,
  ) {
    this.key = key
    this.send = send
    this.delay = delay
    this.baseline = JSON.stringify(content)
    const draft = readDraft(key)
    this.revision = revision
    this.pending = draft
    this.status = draft ? 'draft' : 'saved'
  }

  getStatus = () => this.status
  getDraft = () => this.pending?.content
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private setStatus(status: SaveStatus) {
    this.status = status
    this.listeners.forEach((listener) => listener())
  }

  private write(draft: Draft) {
    try { localStorage.setItem(this.key, JSON.stringify(draft)) } catch { /* keep changes in memory */ }
  }

  private clear(draft: Draft | undefined) {
    if (!draft || readDraft(this.key)?.version !== draft.version) return
    try { localStorage.removeItem(this.key) } catch { /* storage is optional */ }
  }

  change(content: Json) {
    if (this.status === 'draft') return
    const next = JSON.stringify(content)
    if (this.pending && JSON.stringify(this.pending.content) === next) return
    if (!this.inFlight && next === this.baseline) {
      clearTimeout(this.timer)
      this.clear(this.pending)
      this.pending = undefined
      this.setStatus('saved')
      return
    }
    this.pending = { revision: this.revision, content, version: crypto.randomUUID() }
    this.write(this.pending)
    if (this.status !== 'conflict') this.schedule()
  }

  private schedule() {
    clearTimeout(this.timer)
    this.setStatus(this.inFlight ? 'saving' : 'pending')
    this.timer = setTimeout(() => { void this.flush() }, this.delay)
  }

  resumeDraft() {
    if (!this.pending || this.status !== 'draft') return
    this.revision = this.pending.revision
    this.schedule()
  }

  useSaved(revision: number, content: Json) {
    clearTimeout(this.timer)
    this.clear(this.pending)
    this.pending = undefined
    this.baseline = JSON.stringify(content)
    this.revision = revision
    this.setStatus('saved')
  }

  rebase(revision: number) {
    if (!this.pending || this.status !== 'conflict') return
    this.revision = revision
    this.pending = { ...this.pending, revision }
    this.write(this.pending)
    void this.flush(true)
  }

  async flush(replace = false) {
    if (this.inFlight || !this.pending || this.status === 'draft' || (this.status === 'conflict' && !replace)) return
    clearTimeout(this.timer)
    const submitted = this.pending
    this.inFlight = true
    this.setStatus('saving')
    try {
      this.revision = await this.send(this.revision, submitted.content)
      this.baseline = JSON.stringify(submitted.content)
      if (this.pending === submitted || (this.pending && JSON.stringify(this.pending.content) === this.baseline)) {
        this.clear(this.pending)
        this.pending = undefined
      } else if (this.pending) {
        this.pending = { ...this.pending, revision: this.revision }
        if (readDraft(this.key)?.version === this.pending.version) this.write(this.pending)
      }
      if (this.pending) this.schedule()
      else this.setStatus('saved')
    } catch (error) {
      clearTimeout(this.timer)
      this.setStatus(error instanceof RevisionConflict ? 'conflict' : 'error')
    } finally {
      this.inFlight = false
    }
  }
}
