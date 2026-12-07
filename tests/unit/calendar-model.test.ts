import { describe, expect, it } from 'vitest'
import { calendarItems, changePeriod, itemsForDay, periodDays } from '../../src/features/productivity/calendar-model'
import { bogotaInput, bogotaTimestamp } from '../../src/features/productivity/format'
import type { Project, Task } from '../../src/features/workspace/model'
import type { CalendarEvent } from '../../src/features/productivity/repository'

const task = { id: 't1', project_id: 'p1', title: 'Entrega', due_date: '2026-12-10', status: 'pending' } as Task
const project = { id: 'p1', name: 'Sitio', start_date: '2026-12-01', estimated_end_date: '2026-12-20' } as Project
const event = {
  id: 'e1', project_id: null, title: 'Reunión', event_type: 'meeting', starts_at: '2026-12-11T02:30:00Z', ends_at: null,
  all_day_date: null, all_day_end_date: null,
} as CalendarEvent

describe('modelo de calendario', () => {
  it('combina tareas, proyectos y eventos ordenados por fecha', () => {
    const items = calendarItems([task, { ...task, id: 't2', status: 'cancelled' }], [project], [event])
    expect(items.map((item) => item.category)).toEqual(['Inicio de proyecto', 'Vencimiento', 'Reunión', 'Entrega de proyecto'])
  })

  it('usa la zona horaria de Bogotá para los eventos con hora', () => {
    const [item] = calendarItems([], [], [event])
    expect(item).toMatchObject({ start: '2026-12-10', time: '21:30' })
  })

  it('abarca eventos de varios días', () => {
    const items = calendarItems([], [], [{ ...event, starts_at: null, all_day_date: '2026-12-02', all_day_end_date: '2026-12-04' }])
    expect(itemsForDay(items, '2026-12-03')).toHaveLength(1)
    expect(itemsForDay(items, '2026-12-05')).toHaveLength(0)
  })

  it('genera la cuadrícula mensual desde lunes y cambia de periodo', () => {
    const days = periodDays('2026-12-15', 'month')
    expect(days).toHaveLength(42)
    expect(days[0]).toBe('2026-11-30')
    expect(changePeriod('2026-12-15', 'month', 1)).toBe('2027-01-01')
    expect(changePeriod('2026-12-15', 'week', -1)).toBe('2026-12-08')
  })

  it('convierte fechas locales y rechaza valores inválidos', () => {
    expect(bogotaTimestamp('2026-12-10T21:30')).toBe('2026-12-11T02:30:00.000Z')
    expect(bogotaInput('2026-12-11T02:30:00Z')).toBe('2026-12-10T21:30')
    expect(() => bogotaTimestamp('2026-02-31T10:00')).toThrow()
  })
})
