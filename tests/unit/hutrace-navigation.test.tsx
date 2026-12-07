import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import type { Session, User } from '@supabase/supabase-js'
import App from '../../src/App'
import { AuthContext } from '../../src/features/auth/auth-context'
import { ThemeProvider } from '../../src/features/settings/theme-provider'

it('usa Hutrace en Inicio y permite abrir la creación de un proyecto', async () => {
  const owner: User = { id: 'owner-test', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' }
  const session: Session = { access_token: 'test', refresh_token: 'test', token_type: 'bearer', expires_in: 0, user: owner }
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  for (const key of [['projects'], ['clients'], ['tasks'], ['events'], ['journal', 'commitments'], ['activity', 'all'], ['time-entries'], ['finance', 'entries']]) client.setQueryData(key, [])
  const interact = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/inicio']}>
      <QueryClientProvider client={client}>
        <ThemeProvider>
          <AuthContext.Provider value={{ user: owner, session, isAuthorized: true, isLoading: false, error: null, signInWithGoogle: vi.fn(), signOut: vi.fn() }}>
            <App />
          </AuthContext.Provider>
        </ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )

  expect(await screen.findByRole('heading', { name: 'Inicio', level: 1 })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Inicio de Hutrace' })).toBeInTheDocument()
  expect(screen.queryByText('Fundamentos activos')).not.toBeInTheDocument()
  await interact.click(screen.getByRole('link', { name: 'Nuevo proyecto' }))
  expect(await screen.findByRole('dialog', { name: 'Nuevo proyecto' })).toBeVisible()
  expect(screen.getByLabelText('Nombre')).toBeVisible()
})
