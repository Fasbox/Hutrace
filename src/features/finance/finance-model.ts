import { entrySeconds, type TimeEntry } from '@/features/time/time-model'
import type { Tables } from '@/types/database.generated'

export type FinanceEntry = Tables<'finance_entries'>
export type ProjectRate = Tables<'project_rates'>

export const kindLabels = { income: 'Ingreso', expense: 'Gasto' }
export const statusLabels = { paid: 'Pagado', pending: 'Pendiente' }

/** Convierte «1250,50» o «1250.5» en unidades menores (centavos). Sin separadores de miles. */
export function parseMoney(text: string) {
  const clean = text.trim().replace(',', '.')
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(clean)) return undefined
  const [whole = '0', fraction = ''] = clean.split('.')
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return minor > 0 ? minor : undefined
}

export function formatMoney(minor: number, currency: string) {
  try {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency, maximumFractionDigits: 2 }).format(minor / 100)
  } catch {
    return (minor / 100).toFixed(2) + ' ' + currency
  }
}

export function minorToInput(minor: number) {
  return (minor / 100).toFixed(2).replace(/\.00$/, '')
}

export type CurrencySummary = {
  currency: string
  incomePaid: number
  incomePending: number
  expensePaid: number
  expensePending: number
  /** Ingresos menos gastos, incluyendo lo pendiente. */
  result: number
  /** Ingresos cobrados menos gastos pagados. */
  cash: number
  /** Horas facturables valoradas con la tarifa del proyecto, solo si está en esta moneda. */
  timeValue: number | null
  /** Resultado dividido entre todas las horas registradas. */
  effectiveHourly: number | null
}

export type ProjectFinance = { currencies: CurrencySummary[]; seconds: number; billableSeconds: number }

/** Resume por moneda: nunca mezcla monedas distintas. */
export function summarize(entries: FinanceEntry[], time: Pick<TimeEntry, 'started_at' | 'ended_at' | 'billable'>[], rate: Pick<ProjectRate, 'hourly_rate_minor' | 'currency'> | undefined, now: number): ProjectFinance {
  const seconds = time.reduce((sum, entry) => sum + entrySeconds(entry, now), 0)
  const billableSeconds = time.reduce((sum, entry) => sum + (entry.billable ? entrySeconds(entry, now) : 0), 0)
  const map = new Map<string, CurrencySummary>()
  const get = (currency: string) => {
    const existing = map.get(currency)
    if (existing) return existing
    const created: CurrencySummary = { currency, incomePaid: 0, incomePending: 0, expensePaid: 0, expensePending: 0, result: 0, cash: 0, timeValue: null, effectiveHourly: null }
    map.set(currency, created)
    return created
  }
  for (const entry of entries) {
    const summary = get(entry.currency)
    if (entry.kind === 'income') summary[entry.status === 'paid' ? 'incomePaid' : 'incomePending'] += entry.amount_minor
    else summary[entry.status === 'paid' ? 'expensePaid' : 'expensePending'] += entry.amount_minor
  }
  if (rate && billableSeconds > 0) get(rate.currency)
  for (const summary of map.values()) {
    summary.result = summary.incomePaid + summary.incomePending - summary.expensePaid - summary.expensePending
    summary.cash = summary.incomePaid - summary.expensePaid
    if (rate?.currency === summary.currency) summary.timeValue = Math.round(rate.hourly_rate_minor * billableSeconds / 3600)
    summary.effectiveHourly = seconds >= 60 ? Math.round(summary.result * 3600 / seconds) : null
  }
  return { currencies: [...map.values()].sort((a, b) => a.currency.localeCompare(b.currency)), seconds, billableSeconds }
}
