import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { TasksWorkspace } from '../../src/features/tasks/tasks-page'
import type { Project, Task } from '../../src/features/workspace/model'
import * as repository from '../../src/features/workspace/repository'

it('permite cambiar el estado del Kanban con un selector', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  const project: Project = {
    id: 'project-test', user_id: 'owner-test', name: 'Proyecto de prueba', position: 0, status: 'active',
    priority: 'medium', client_id: null, color: null, completed_at: null, created_at: '', updated_at: '',
    deleted_at: null, description: null, deliverables: null, estimated_end_date: null, icon: null,
    is_favorite: false, objectives: null, scope: null, start_date: null, archived_at: null,
  }
  const task: Task = {
    id: 'task-test', user_id: 'owner-test', project_id: project.id, parent_id: null, title: 'Entregar informe',
    status: 'pending', priority: 'medium', position: 1, plain_text: '', description: [],
    created_at: '', updated_at: '', start_date: null, due_date: null, deleted_at: null, completed_at: null, recurrence_unit: null, recurrence_every: null,
  }
  client.setQueryData(['projects'], [project])
  client.setQueryData(['tasks'], [task])
  client.setQueryData(['tags'], [])
  client.setQueryData(['task-tags'], [])
  const invalidate = vi.spyOn(client, 'invalidateQueries').mockResolvedValue()
  const move = vi.spyOn(repository, 'placeTask').mockImplementation((_id, status) => {
    client.setQueryData(['tasks'], [{ ...task, status }])
    return Promise.resolve()
  })

  try {
    const interact = userEvent.setup()
    render(<MemoryRouter><QueryClientProvider client={client}><TasksWorkspace /></QueryClientProvider></MemoryRouter>)
    await interact.click(await screen.findByRole('button', { name: 'Kanban' }))
    await interact.selectOptions(screen.getByRole('combobox', { name: 'Estado de Entregar informe' }), 'completed')
    await waitFor(() => expect(move).toHaveBeenCalledWith(task.id, 'completed', undefined))
    expect(screen.getByRole('combobox', { name: 'Estado de Entregar informe' })).toHaveValue('completed')
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['tasks'] })
  } finally {
    move.mockRestore()
    invalidate.mockRestore()
  }
})
