import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Empty } from '@/features/workspace/components'
import { todayInBogota, type Task } from '@/features/workspace/model'

export function TaskCalendar({ tasks, open }: { tasks: Task[]; open: (id: string) => void }) {
  const [month, setMonth] = useState(() => new Date(todayInBogota().slice(0, 7) + '-01T00:00:00Z'))
  const year = month.getUTCFullYear()
  const number = month.getUTCMonth()
  const days = new Date(Date.UTC(year, number + 1, 0)).getUTCDate()
  const offset = (month.getUTCDay() + 6) % 7
  const prefix = month.toISOString().slice(0, 7)
  const today = todayInBogota()
  const scheduled = new Map<string, Task[]>()
  for (const task of tasks) {
    if (!task.due_date?.startsWith(prefix)) continue
    const list = scheduled.get(task.due_date) ?? []
    list.push(task)
    scheduled.set(task.due_date, list)
  }

  function dayKey(day: number) {
    return `${prefix}-${String(day).padStart(2, '0')}`
  }

  return (
    <section aria-label="Calendario de vencimientos">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-semibold first-letter:uppercase">{new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(month)}</h2>
        <div className="flex gap-1">
          <Button type="button" variant="outline" size="icon" aria-label="Mes anterior" onClick={() => setMonth(new Date(Date.UTC(year, number - 1, 1)))}><ChevronLeft className="size-4" /></Button>
          <Button type="button" variant="outline" size="icon" aria-label="Mes siguiente" onClick={() => setMonth(new Date(Date.UTC(year, number + 1, 1)))}><ChevronRight className="size-4" /></Button>
        </div>
      </div>
      <div className="hidden grid-cols-7 gap-px overflow-hidden rounded-lg border border-border bg-border md:grid">
        {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((day) => <p key={day} className="bg-muted px-2 py-2 text-xs font-medium">{day}</p>)}
        {Array.from({ length: offset }, (_, index) => <div key={`blank-${index}`} className="bg-muted/70" />)}
        {Array.from({ length: days }, (_, index) => {
          const day = index + 1
          const date = dayKey(day)
          return (
            <div key={day} className="min-h-22 min-w-0 bg-card p-1.5">
              <p className={`mb-1 inline-flex size-6 items-center justify-center rounded-full text-xs ${date === today ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>{day}</p>
              {scheduled.get(date)?.map((task) => <button key={task.id} type="button" className="mb-1 block w-full truncate rounded bg-muted px-1 py-1 text-left text-xs hover:bg-secondary" onClick={() => open(task.id)}>{task.title}</button>)}
            </div>
          )
        })}
      </div>
      <div className="grid gap-3 md:hidden">
        {Array.from(scheduled.keys()).sort().map((date) => (
          <div key={date} className="grid gap-1 rounded-lg border border-border p-3">
            <h3 className="text-xs font-semibold text-muted-foreground">{new Intl.DateTimeFormat('es-CO', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(date))}</h3>
            {scheduled.get(date)?.map((task) => <Button key={task.id} type="button" variant="ghost" className="justify-start text-left" onClick={() => open(task.id)}><span className="truncate">{task.title}</span></Button>)}
          </div>
        ))}
        {!scheduled.size && <Empty title="Sin vencimientos este mes" />}
      </div>
    </section>
  )
}
