import { describe, expect, it } from 'vitest'
import { isOverdue, normalizeSearch, progressByProject, taskForm, type Task } from '../../src/features/workspace/model'

function task(values: Partial<Task>): Task {
  return {
    id: 'task', user_id: 'owner', project_id: 'project', parent_id: null, title: 'Entrega',
    description: [], plain_text: '', status: 'pending', priority: 'medium', completed_at: null,
    due_date: null, start_date: null, created_at: '', updated_at: '', deleted_at: null, position: 1, recurrence_unit: null, recurrence_every: null,
    ...values,
  }
}

describe('gestión de tareas', () => {
  it('cuenta tareas principales válidas y excluye subtareas, canceladas y eliminadas', () => {
    const progress = progressByProject([
      task({ id: 'done', status: 'completed' }), task({ id: 'todo' }),
      task({ id: 'child', parent_id: 'todo', status: 'completed' }),
      task({ id: 'cancelled', status: 'cancelled' }),
      task({ id: 'deleted', deleted_at: '2026-12-05T14:00:00Z' }),
    ])
    expect(progress.get('project')).toEqual({ total: 2, done: 1 })
  })

  it('marca como vencidas solo las pendientes con fecha anterior a hoy', () => {
    expect(isOverdue(task({ due_date: '2026-12-04' }), '2026-12-05')).toBe(true)
    expect(isOverdue(task({ due_date: '2026-12-05' }), '2026-12-05')).toBe(false)
    expect(isOverdue(task({ due_date: '2026-12-04', status: 'completed' }), '2026-12-05')).toBe(false)
  })

  it('encuentra texto en español sin exigir coincidencia de tildes', () => {
    expect(normalizeSearch(' Próxima Reunión ')).toBe('proxima reunion')
  })
})

describe('formulario de tareas con repetición', () => {
  const base = { title: 'Informe', project_id: '8f5c1f7a-0a3b-4d2b-9a6e-1f2d3c4b5a69', status: 'pending', priority: 'medium', start_date: '', due_date: '2026-12-10', plain_text: '' }

  it('acepta tareas sin repetición y normaliza los vacíos', () => {
    expect(taskForm.parse(base)).toMatchObject({ recurrence_unit: null, recurrence_every: null })
  })

  it('usa cada 1 por defecto y respeta el intervalo indicado', () => {
    expect(taskForm.parse({ ...base, recurrence_unit: 'week', recurrence_every: '' })).toMatchObject({ recurrence_unit: 'week', recurrence_every: 1 })
    expect(taskForm.parse({ ...base, recurrence_unit: 'month', recurrence_every: '3' })).toMatchObject({ recurrence_unit: 'month', recurrence_every: 3 })
  })

  it('exige vencimiento y un intervalo válido para repetir', () => {
    expect(taskForm.safeParse({ ...base, due_date: '', recurrence_unit: 'day' }).success).toBe(false)
    expect(taskForm.safeParse({ ...base, recurrence_unit: 'day', recurrence_every: '0' }).success).toBe(false)
    expect(taskForm.safeParse({ ...base, recurrence_unit: 'day', recurrence_every: '1.5' }).success).toBe(false)
    expect(taskForm.safeParse({ ...base, recurrence_unit: 'year' }).success).toBe(false)
  })
})
