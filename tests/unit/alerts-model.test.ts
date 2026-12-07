import { describe, expect, it } from 'vitest'
import { buildAlerts } from '../../src/features/alerts/alerts-model'
import type { FinanceEntry } from '../../src/features/finance/finance-model'
import type { CalendarEvent } from '../../src/features/productivity/repository'
import type { TimeEntry } from '../../src/features/time/time-model'
import type { Project, Task } from '../../src/features/workspace/model'

const project = { id: 'p', status: 'active', archived_at: null, deleted_at: null } as Project
const task = (values: Partial<Task>) => ({ id: 't', project_id: 'p', title: 'Entrega', status: 'pending', due_date: null, deleted_at: null, ...values }) as Task
const base = { today: '2026-12-07', now: new Date('2026-12-07T15:00:00Z').getTime(), projects: [project], tasks: [], events: [], time: [], finance: [] }

describe('avisos', () => {
  it('no avisa cuando todo está al día', () => {
    expect(buildAlerts(base)).toEqual([])
  })

  it('separa tareas vencidas y de hoy e ignora proyectos archivados', () => {
    const alerts = buildAlerts({ ...base, tasks: [task({ id: 'a', due_date: '2026-12-01' }), task({ id: 'b', due_date: '2026-12-07' }), task({ id: 'c', due_date: '2026-12-01', status: 'completed' })] })
    expect(alerts.map((alert) => [alert.id, alert.level])).toEqual([['overdue', 'urgent'], ['today', 'info']])
    expect(buildAlerts({ ...base, projects: [{ ...project, archived_at: 'x' }], tasks: [task({ due_date: '2026-12-01' })] })).toEqual([])
  })

  it('avisa de eventos de hoy y mañana, no de pasado mañana', () => {
    const event = (id: string, day: string) => ({ id, title: 'Reunión ' + id, event_type: 'meeting', all_day_date: day, all_day_end_date: null, starts_at: null, ends_at: null, project_id: null }) as CalendarEvent
    const alerts = buildAlerts({ ...base, events: [event('a', '2026-12-07'), event('b', '2026-12-08'), event('c', '2026-12-09')] })
    expect(alerts.map((alert) => alert.id)).toEqual(['event-a', 'event-b'])
    expect(alerts[0]?.level).toBe('urgent')
  })

  it('detecta un temporizador olvidado y cobros pendientes antiguos', () => {
    const timer = { id: 'x', started_at: '2026-12-07T03:00:00Z', ended_at: null, deleted_at: null } as TimeEntry
    const income = (day: string, status: string) => ({ id: day, kind: 'income', status, occurred_on: day, project_id: 'p', description: 'Factura', deleted_at: null }) as FinanceEntry
    const alerts = buildAlerts({ ...base, time: [timer], finance: [income('2026-10-01', 'pending'), income('2026-12-01', 'pending'), income('2026-10-02', 'paid')] })
    expect(alerts.map((alert) => alert.id)).toEqual(['timer', 'stale-income'])
    expect(alerts[1]?.title).toContain('1 cobro pendiente')
  })
})
