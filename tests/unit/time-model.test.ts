import { describe, expect, it } from 'vitest'
import { entrySeconds, formatDuration, groupByDay, parseDuration, totalsBy, type TimeEntry } from '../../src/features/time/time-model'

function entry(values: Partial<TimeEntry>): TimeEntry {
  return {
    id: 'e', user_id: 'u', project_id: 'p1', task_id: null, description: '', started_at: '2026-12-07T15:00:00Z', ended_at: '2026-12-07T16:30:00Z',
    billable: true, created_at: '', updated_at: '', deleted_at: null, ...values,
  }
}

describe('modelo de tiempo', () => {
  it('calcula la duración y cuenta hasta ahora si sigue en curso', () => {
    expect(entrySeconds(entry({}), 0)).toBe(5400)
    expect(entrySeconds(entry({ ended_at: null }), new Date('2026-12-07T15:10:30Z').getTime())).toBe(630)
    expect(entrySeconds(entry({ ended_at: null }), 0)).toBe(0)
  })

  it('formatea horas y minutos', () => {
    expect(formatDuration(5400)).toBe('1:30')
    expect(formatDuration(3725, true)).toBe('1:02:05')
    expect(formatDuration(0)).toBe('0:00')
  })

  it('agrupa por día de Bogotá y suma los totales', () => {
    const groups = groupByDay([
      entry({ id: 'a', started_at: '2026-12-07T03:00:00Z', ended_at: '2026-12-07T04:00:00Z' }),
      entry({ id: 'b', started_at: '2026-12-07T15:00:00Z', ended_at: '2026-12-07T16:00:00Z' }),
      entry({ id: 'c', started_at: '2026-12-06T15:00:00Z', ended_at: '2026-12-06T15:30:00Z' }),
    ], 0)
    expect(groups.map((group) => [group.day, group.seconds])).toEqual([['2026-12-07', 3600], ['2026-12-06', 1800 + 3600]])
  })

  it('separa el tiempo facturable por proyecto y tarea', () => {
    const entries = [entry({ task_id: 't1' }), entry({ task_id: 't1', billable: false }), entry({ project_id: 'p2' })]
    expect(totalsBy(entries, 'project_id', 0).get('p1')).toEqual({ seconds: 10800, billable: 5400 })
    expect(totalsBy(entries, 'task_id', 0).get('t1')).toEqual({ seconds: 10800, billable: 5400 })
    expect(totalsBy(entries, 'task_id', 0).get(null)).toEqual({ seconds: 5400, billable: 5400 })
  })

  it('interpreta duraciones escritas a mano', () => {
    expect(parseDuration('1:30')).toBe(5400)
    expect(parseDuration('1,5')).toBe(5400)
    expect(parseDuration('2h')).toBe(7200)
    expect(parseDuration('45 min')).toBe(2700)
    expect(parseDuration('abc')).toBeUndefined()
    expect(parseDuration('1:75')).toBeUndefined()
  })
})
