import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../../src/components/ui/button'

describe('Button', () => {
  it('es operable por teclado', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Guardar</Button>)
    await userEvent.setup().tab()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: 'Guardar' })).toHaveFocus()
    expect(onClick).toHaveBeenCalledOnce()
  })
})
