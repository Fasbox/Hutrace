import { describe, expect, it } from 'vitest'
import { formatMoney, minorToInput, parseMoney, summarize, type FinanceEntry } from '../../src/features/finance/finance-model'

function entry(values: Partial<FinanceEntry>): FinanceEntry {
  return {
    id: 'f', user_id: 'u', project_id: 'p', kind: 'income', amount_minor: 100, currency: 'COP', occurred_on: '2026-12-01',
    status: 'paid', description: '', created_at: '', updated_at: '', deleted_at: null, ...values,
  }
}
const hour = { started_at: '2026-12-01T10:00:00Z', ended_at: '2026-12-01T11:00:00Z', billable: true }

describe('modelo financiero', () => {
  it('interpreta importes sin ambigüedad', () => {
    expect(parseMoney('1250')).toBe(125000)
    expect(parseMoney('1250,5')).toBe(125050)
    expect(parseMoney('0.99')).toBe(99)
    expect(parseMoney('1.234,56')).toBeUndefined()
    expect(parseMoney('-5')).toBeUndefined()
    expect(parseMoney('0')).toBeUndefined()
    expect(parseMoney('1.234')).toBeUndefined()
    expect(parseMoney('abc')).toBeUndefined()
    expect(minorToInput(125050)).toBe('1250.50')
    expect(minorToInput(125000)).toBe('1250')
  })

  it('formatea la moneda y tolera códigos desconocidos', () => {
    expect(formatMoney(150000, 'USD')).toContain('1.500')
    expect(formatMoney(150000, 'ZZZ')).toContain('ZZZ')
  })

  it('resume por moneda sin mezclar divisas', () => {
    const result = summarize([
      entry({ amount_minor: 1000000 }),
      entry({ amount_minor: 500000, status: 'pending' }),
      entry({ kind: 'expense', amount_minor: 200000 }),
      entry({ kind: 'expense', amount_minor: 3000, currency: 'USD', status: 'pending' }),
    ], [hour, hour], { hourly_rate_minor: 100000, currency: 'COP' }, 0)
    const cop = result.currencies.find((item) => item.currency === 'COP')
    const usd = result.currencies.find((item) => item.currency === 'USD')
    expect(cop).toMatchObject({ incomePaid: 1000000, incomePending: 500000, expensePaid: 200000, result: 1300000, cash: 800000, timeValue: 200000, effectiveHourly: 650000 })
    expect(usd).toMatchObject({ expensePending: 3000, result: -3000, timeValue: null })
    expect(result.seconds).toBe(7200)
  })

  it('no inventa un ingreso por hora sin tiempo y no cuenta horas no facturables', () => {
    const none = summarize([entry({})], [], undefined, 0)
    expect(none.currencies[0]?.effectiveHourly).toBeNull()
    const free = summarize([], [{ ...hour, billable: false }], { hourly_rate_minor: 100, currency: 'COP' }, 0)
    expect(free.billableSeconds).toBe(0)
    expect(free.currencies).toEqual([])
  })
})
