import { describe, expect, it } from 'vitest'
import { cn } from '../../src/lib/utils'

describe('cn', () => {
  it('combina clases condicionales y resuelve conflictos de Tailwind', () => {
    const isHidden = Boolean(undefined)
    expect(cn('px-2 text-sm', isHidden && 'hidden', 'px-4')).toBe('text-sm px-4')
  })
})
