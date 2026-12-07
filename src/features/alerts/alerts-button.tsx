import * as Dialog from '@radix-ui/react-dialog'
import { Bell, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { financeEntriesQuery } from '@/features/finance/finance-repository'
import { eventsQuery } from '@/features/productivity/repository'
import { timeEntriesQuery } from '@/features/time/time-repository'
import { useNow } from '@/features/time/use-now'
import { bogotaDay } from '@/features/productivity/format'
import { projectsQuery, tasksQuery } from '@/features/workspace/repository'
import { buildAlerts } from './alerts-model'

export function AlertsButton() {
  const [open, setOpen] = useState(false)
  const projects = useQuery(projectsQuery)
  const tasks = useQuery(tasksQuery)
  const events = useQuery(eventsQuery)
  const time = useQuery(timeEntriesQuery)
  const finance = useQuery(financeEntriesQuery)
  const now = useNow(true, 60_000)
  const ready = projects.data && tasks.data && events.data && time.data && finance.data
  const alerts = ready ? buildAlerts({ today: bogotaDay(new Date(now)), now, projects: projects.data, tasks: tasks.data, events: events.data, time: time.data, finance: finance.data }) : []
  const urgent = alerts.filter((alert) => alert.level === 'urgent').length

  return <Dialog.Root open={open} onOpenChange={setOpen}>
    <Dialog.Trigger asChild>
      <Button size="icon" variant="ghost" className="relative" aria-label={alerts.length ? 'Avisos: ' + alerts.length : 'Avisos'}>
        <Bell className="size-4" />
        {alerts.length > 0 && <span aria-hidden="true" className={'absolute right-1 top-1 size-2 rounded-full ' + (urgent ? 'bg-destructive' : 'bg-primary')} />}
      </Button>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
      <Dialog.Content className="fixed right-3 top-16 z-50 w-[calc(100%-1.5rem)] max-w-sm overflow-hidden rounded-xl border border-border bg-popover shadow-2xl focus:outline-none">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <Dialog.Title className="font-semibold">Avisos</Dialog.Title>
          <Dialog.Description className="sr-only">Pendientes que requieren tu atención.</Dialog.Description>
          <Dialog.Close className="rounded p-1 text-muted-foreground hover:bg-muted" aria-label="Cerrar"><X className="size-4" /></Dialog.Close>
        </div>
        <div className="max-h-[70vh] overflow-y-auto">
          {!ready ? <p className="p-4 text-sm text-muted-foreground">Cargando…</p> : alerts.length === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">Todo al día. No hay avisos.</p> :
            <ul className="divide-y divide-border">{alerts.map((alert) => <li key={alert.id}>
              <Link to={alert.href} onClick={() => setOpen(false)} className="grid gap-0.5 px-4 py-3 text-sm hover:bg-muted">
                <span className={'font-medium ' + (alert.level === 'urgent' ? 'text-destructive' : '')}>{alert.title}</span>
                {alert.detail && <span className="wrap-anywhere text-muted-foreground">{alert.detail}</span>}
              </Link>
            </li>)}</ul>}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
