import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { bogotaDay, dayLabel, formText } from '@/features/productivity/format'
import { formatDuration, type TimeEntry } from '@/features/time/time-model'
import { timeEntriesQuery } from '@/features/time/time-repository'
import { useNow } from '@/features/time/use-now'
import { Badge, CreateButton, Empty, Field, FormDialog, Input, LoadFailure, Options, PageHeader, Select } from '@/features/workspace/components'
import { projectsQuery } from '@/features/workspace/repository'
import { useChange } from '@/features/workspace/use-change'
import { formatMoney, kindLabels, minorToInput, parseMoney, statusLabels, summarize, type CurrencySummary, type FinanceEntry, type ProjectRate } from './finance-model'
import { financeEntriesQuery, projectRatesQuery, saveFinanceEntry, saveRate, trashFinanceEntry } from './finance-repository'

const keys = ['finance']
const defaultCurrency = 'COP'

export default function FinancePage() {
  const entries = useQuery(financeEntriesQuery)
  const rates = useQuery(projectRatesQuery)
  const time = useQuery(timeEntriesQuery)
  const projects = useQuery(projectsQuery)
  const now = useNow(Boolean(time.data?.some((entry) => !entry.ended_at)))
  if (entries.isPending || rates.isPending || time.isPending || projects.isPending) return <><PageHeader title="Finanzas" /><RouteSkeleton /></>
  if (entries.isError || rates.isError || time.isError || projects.isError) {
    return <><PageHeader title="Finanzas" /><LoadFailure retry={() => { void entries.refetch(); void rates.refetch(); void time.refetch(); void projects.refetch() }} /></>
  }
  const total = summarize(entries.data, time.data, undefined, now)
  const rows = projects.data.filter((project) => !project.deleted_at).map((project) => ({
    project,
    finance: summarize(entries.data.filter((entry) => entry.project_id === project.id), time.data.filter((entry) => entry.project_id === project.id), rates.data.find((rate) => rate.project_id === project.id), now),
  })).filter((row) => row.finance.currencies.length || row.finance.seconds)
  return <>
    <PageHeader title="Finanzas" detail="Cada moneda se calcula por separado; no se convierten divisas." />
    {total.currencies.length ? <div className="grid gap-5">
      {total.currencies.map((summary) => <section key={summary.currency} aria-label={'Totales en ' + summary.currency}>
        <h2 className="mb-2 font-semibold">Todos los proyectos · {summary.currency}</h2>
        <Tiles summary={summary} />
      </section>)}
      <section aria-label="Resultado por proyecto">
        <h2 className="mb-2 font-semibold">Por proyecto</h2>
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {rows.map(({ project, finance }) => <li key={project.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
            <Link className="min-w-0 flex-1 truncate font-medium text-primary hover:underline" to={'/proyectos/' + project.id + '?panel=finanzas'}>{project.name}</Link>
            <span className="text-muted-foreground">{formatDuration(finance.seconds)} h</span>
            {finance.currencies.map((summary) => <span key={summary.currency} className="tabular-nums">{formatMoney(summary.result, summary.currency)}</span>)}
          </li>)}
        </ul>
      </section>
    </div> : <Empty title="Aún no hay movimientos" detail="Registra ingresos y gastos desde la pestaña Finanzas de cada proyecto." />}
  </>
}

function Tiles({ summary }: { summary: CurrencySummary }) {
  const tiles: [string, number | null][] = [
    ['Ingresos cobrados', summary.incomePaid], ['Por cobrar', summary.incomePending],
    ['Gastos pagados', summary.expensePaid], ['Gastos pendientes', summary.expensePending],
    ['Resultado', summary.result], ['En caja', summary.cash],
    ['Valor del tiempo facturable', summary.timeValue], ['Resultado por hora', summary.effectiveHourly],
  ]
  return <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
    {tiles.filter(([, value]) => value !== null).map(([label, value]) => <div key={label} className="rounded-lg border border-border bg-card p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={'mt-1 text-lg font-semibold tabular-nums ' + (label === 'Resultado' && (value ?? 0) < 0 ? 'text-destructive' : '')}>{formatMoney(value ?? 0, summary.currency)}</dd>
    </div>)}
  </dl>
}

export function FinanceWorkspace({ projectId, readOnly = false }: { projectId: string; readOnly?: boolean }) {
  const entries = useQuery(financeEntriesQuery)
  const rates = useQuery(projectRatesQuery)
  const time = useQuery(timeEntriesQuery)
  const change = useChange()
  const [editing, setEditing] = useState<FinanceEntry | 'new'>()
  const now = useNow(Boolean(time.data?.some((entry) => !entry.ended_at)))
  if (entries.isPending || rates.isPending || time.isPending) return <RouteSkeleton />
  if (entries.isError || rates.isError || time.isError) return <LoadFailure retry={() => { void entries.refetch(); void rates.refetch(); void time.refetch() }} />

  const mine = entries.data.filter((entry) => entry.project_id === projectId)
  const rate = rates.data.find((item) => item.project_id === projectId)
  const hours: TimeEntry[] = time.data.filter((entry) => entry.project_id === projectId)
  const finance = summarize(mine, hours, rate, now)

  return <section className="grid gap-5">
    <RateForm rate={rate} readOnly={readOnly} busy={change.busy} onSave={(minor, currency) => change.act(() => saveRate(projectId, minor, currency, Boolean(rate)), keys)} />
    {finance.currencies.map((summary) => <section key={summary.currency} aria-label={'Resumen en ' + summary.currency}>
      <h2 className="mb-2 font-semibold">Resumen · {summary.currency}</h2>
      <Tiles summary={summary} />
    </section>)}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">Tiempo registrado: <strong className="text-foreground">{formatDuration(finance.seconds)} h</strong> · Facturable: <strong className="text-foreground">{formatDuration(finance.billableSeconds)} h</strong></p>
      {!readOnly && <CreateButton onClick={() => setEditing('new')}>Nuevo movimiento</CreateButton>}
    </div>
    {mine.length ? <ul className="divide-y divide-border rounded-lg border border-border bg-card">
      {mine.map((entry) => <li key={entry.id} className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm">
        <div className="min-w-0 flex-1">
          <p className="wrap-anywhere font-medium">{entry.description || kindLabels[entry.kind as keyof typeof kindLabels]}</p>
          <p className="text-xs text-muted-foreground">{dayLabel(entry.occurred_on)}</p>
        </div>
        <Badge tone={entry.kind === 'expense' ? 'danger' : 'accent'}>{kindLabels[entry.kind as keyof typeof kindLabels]}</Badge>
        {entry.status === 'pending' && <Badge>{statusLabels.pending}</Badge>}
        <span className="tabular-nums">{(entry.kind === 'expense' ? '−' : '') + formatMoney(entry.amount_minor, entry.currency)}</span>
        {!readOnly && <>
          <Button size="icon" variant="ghost" aria-label={'Editar movimiento ' + (entry.description || entry.kind)} onClick={() => setEditing(entry)}><Pencil className="size-4" /></Button>
          <Button size="icon" variant="ghost" aria-label={'Enviar a la papelera el movimiento ' + (entry.description || entry.kind)} disabled={change.busy}
            onClick={() => { if (window.confirm('¿Enviar este movimiento a la papelera?')) change.act(() => trashFinanceEntry(entry.id), keys) }}><Trash2 className="size-4 text-destructive" /></Button>
        </>}
      </li>)}
    </ul> : <Empty title="Aún no hay movimientos en este proyecto" />}
    {editing && <EntryDialog entry={editing === 'new' ? undefined : editing} currency={rate?.currency ?? defaultCurrency} onClose={() => setEditing(undefined)}
      onSave={async (values, id) => { await change.run(() => saveFinanceEntry({ ...values, project_id: projectId }, id), keys) }} />}
  </section>
}

function RateForm({ rate, readOnly, busy, onSave }: { rate: ProjectRate | undefined; readOnly: boolean; busy: boolean; onSave: (minor: number, currency: string) => void }) {
  const [error, setError] = useState('')
  return <form className="grid gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_8rem_auto] sm:items-end" aria-label="Tarifa por hora" key={rate?.updated_at ?? 'new'}
    onSubmit={(event) => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      const minor = parseMoney(formText(data, 'rate'))
      const currency = formText(data, 'currency').toUpperCase()
      if (!minor || !/^[A-Z]{3}$/.test(currency)) { setError('Escribe una tarifa mayor que cero y una moneda de tres letras.'); return }
      setError('')
      onSave(minor, currency)
    }}>
    <Field label="Tarifa por hora"><Input name="rate" inputMode="decimal" defaultValue={rate ? minorToInput(rate.hourly_rate_minor) : ''} disabled={readOnly} placeholder="Ej. 80000" /></Field>
    <Field label="Moneda"><Input name="currency" maxLength={3} defaultValue={rate?.currency ?? defaultCurrency} disabled={readOnly} /></Field>
    {!readOnly && <Button type="submit" variant="outline" disabled={busy}>Guardar tarifa</Button>}
    {error && <p role="alert" className="text-sm text-destructive sm:col-span-3">{error}</p>}
  </form>
}

function EntryDialog({ entry, currency, onClose, onSave }: {
  entry: FinanceEntry | undefined; currency: string; onClose: () => void
  onSave: (values: { kind: string; amount_minor: number; currency: string; occurred_on: string; status: string; description: string; project_id: string }, id?: string) => Promise<void>
}) {
  const [today] = useState(() => bogotaDay(new Date()))
  return <FormDialog title={entry ? 'Editar movimiento' : 'Nuevo movimiento'} onClose={onClose} onSave={async (form) => {
    const data = new FormData(form)
    const amount = parseMoney(formText(data, 'amount'))
    const code = formText(data, 'currency').toUpperCase()
    if (!amount) throw new Error('Escribe un importe mayor que cero, con punto o coma decimal y sin separadores de miles.')
    if (!/^[A-Z]{3}$/.test(code)) throw new Error('La moneda debe tener tres letras, por ejemplo COP o USD.')
    await onSave({ project_id: '', kind: formText(data, 'kind'), amount_minor: amount, currency: code, occurred_on: formText(data, 'date'), status: formText(data, 'status'), description: formText(data, 'description') }, entry?.id)
  }}>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Tipo"><Select name="kind" defaultValue={entry?.kind ?? 'income'}><Options labels={kindLabels} /></Select></Field>
      <Field label="Estado"><Select name="status" defaultValue={entry?.status ?? 'paid'}><Options labels={statusLabels} /></Select></Field>
      <Field label="Importe"><Input name="amount" inputMode="decimal" required defaultValue={entry ? minorToInput(entry.amount_minor) : ''} /></Field>
      <Field label="Moneda"><Input name="currency" maxLength={3} required defaultValue={entry?.currency ?? currency} /></Field>
      <Field label="Fecha"><Input name="date" type="date" required defaultValue={entry?.occurred_on ?? today} /></Field>
    </div>
    <Field label="Descripción"><Input name="description" maxLength={200} defaultValue={entry?.description} /></Field>
  </FormDialog>
}
