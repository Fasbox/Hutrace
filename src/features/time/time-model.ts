import { bogotaDay } from '@/features/productivity/format'
import type { Tables } from '@/types/database.generated'

export type TimeEntry = Tables<'time_entries'>

/** Segundos de una entrada. Si sigue en curso, cuenta hasta `now`. */
export function entrySeconds(entry: Pick<TimeEntry, 'started_at' | 'ended_at'>, now: number) {
  const end = entry.ended_at ? new Date(entry.ended_at).getTime() : now
  return Math.max(0, Math.floor((end - new Date(entry.started_at).getTime()) / 1000))
}

export function formatDuration(seconds: number, withSeconds = false) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const base = hours + ':' + String(minutes).padStart(2, '0')
  return withSeconds ? base + ':' + String(seconds % 60).padStart(2, '0') : base
}

/** Agrupa por día de Bogotá, del más reciente al más antiguo, con el total de cada día. */
export function groupByDay(entries: TimeEntry[], now: number) {
  const days = new Map<string, TimeEntry[]>()
  for (const entry of [...entries].sort((a, b) => b.started_at.localeCompare(a.started_at))) {
    const key = bogotaDay(entry.started_at)
    days.set(key, [...(days.get(key) ?? []), entry])
  }
  return [...days].map(([day, items]) => ({ day, items, seconds: items.reduce((sum, item) => sum + entrySeconds(item, now), 0) }))
}

export function totalsBy(entries: TimeEntry[], key: 'project_id' | 'task_id', now: number) {
  const totals = new Map<string | null, { seconds: number; billable: number }>()
  for (const entry of entries) {
    const id = entry[key]
    const current = totals.get(id) ?? { seconds: 0, billable: 0 }
    const seconds = entrySeconds(entry, now)
    totals.set(id, { seconds: current.seconds + seconds, billable: current.billable + (entry.billable ? seconds : 0) })
  }
  return totals
}

/** Interpreta «1:30», «1.5», «90m» o «2h» y devuelve segundos, o undefined si no es válido. */
export function parseDuration(value: string) {
  const text = value.trim().toLowerCase().replace(',', '.')
  let match = /^(\d+):([0-5]\d)$/.exec(text)
  if (match) return Number(match[1]) * 3600 + Number(match[2]) * 60
  match = /^(\d+(?:\.\d+)?)\s*h?$/.exec(text)
  if (match) return Math.round(Number(match[1]) * 3600)
  match = /^(\d+)\s*m(?:in)?$/.exec(text)
  if (match) return Number(match[1]) * 60
  return undefined
}
