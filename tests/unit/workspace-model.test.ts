import { describe, expect, it } from 'vitest'
import { isOverdue, normalizeSearch, progressByProject, type Task } from '../../src/features/workspace/model'

function task(values: Partial<Task>): Task {
  return {
    id: 'task', user_id: 'owner', project_id: 'project', parent_id: null, title: 'Entrega',
    description: [], plain_text: '', status: 'pending', priority: 'medium', completed_at: null,
    due_date: null, start_date: null, created_at: '', updated_at: '', deleted_at: null, position: 1,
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
