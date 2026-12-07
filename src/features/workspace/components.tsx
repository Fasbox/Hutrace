import * as Dialog from '@radix-ui/react-dialog'
import { ArrowUpRight, CircleAlert, LoaderCircle, Plus, X } from 'lucide-react'
import { useState, type ComponentProps, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function PageHeader({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 pb-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {detail && <p className="mt-1 text-sm text-muted-foreground">{detail}</p>}
      </div>
      {action}
    </header>
  )
}

export function Empty({ title, detail, children }: { title: string; detail?: string | undefined; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-border px-4 py-9 text-center">
      <p className="font-medium">{title}</p>
      {detail && <p className="mt-1 text-sm text-muted-foreground">{detail}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}

export function LoadFailure({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-4 py-3 text-sm">
      <CircleAlert className="size-4 text-destructive" aria-hidden="true" />
      <span>No pudimos cargar la información.</span>
      <Button type="button" variant="outline" size="sm" onClick={retry}>Reintentar</Button>
    </div>
  )
}

export function CreateButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <Button type="button" onClick={onClick}><Plus className="size-4" aria-hidden="true" />{children}</Button>
}

export function CreateLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Button asChild variant="outline">
      <Link to={to}>{children}<ArrowUpRight className="size-4" aria-hidden="true" /></Link>
    </Button>
  )
}

const control = 'min-h-10 w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(control, className)} {...props} />
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(control, className)} {...props} />
}

export function TextArea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(control, 'min-h-20 resize-y', className)} {...props} />
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1.5 text-sm font-medium"><span>{label}</span>{children}</label>
}

export function Options({ labels }: { labels: Record<string, string> }) {
  return Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)
}

export function Badge({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'danger' | 'accent' }) {
  return (
    <span className={cn('inline-flex max-w-full rounded px-2 py-0.5 text-xs font-medium',
      tone === 'danger' ? 'bg-destructive/10 text-destructive' : tone === 'accent' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground')}>
      {children}
    </span>
  )
}

export function FormDialog({ title, onClose, onSave, children, details, actions, side = false, readOnly = false }: {
  title: string; onClose: () => void; onSave: (form: HTMLFormElement) => Promise<void>
  children: ReactNode; details?: ReactNode; actions?: ReactNode; side?: boolean; readOnly?: boolean
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || readOnly) return
    setError('')
    setSaving(true)
    try {
      await onSave(event.currentTarget)
      onClose()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No pudimos guardar los cambios.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open && !saving) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <Dialog.Content onInteractOutside={(event) => event.preventDefault()} className={cn('fixed z-50 overflow-auto border border-border bg-popover shadow-lg focus:outline-none',
          side
            ? 'inset-0 w-full sm:inset-y-0 sm:left-auto sm:right-0 sm:max-w-xl'
            : 'left-1/2 top-1/2 max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 rounded-xl'
        )}>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-popover px-5 py-3">
            <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
            <Dialog.Description className="sr-only">Completa o edita los campos.</Dialog.Description>
            <Dialog.Close asChild><Button type="button" variant="ghost" size="icon" aria-label="Cerrar" disabled={saving}><X className="size-4" /></Button></Dialog.Close>
          </div>
          <form onSubmit={(event) => void submit(event)} className="grid gap-4 px-5 py-5">
            <fieldset disabled={readOnly} className="grid min-w-0 gap-4">{children}</fieldset>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            {!readOnly && <div className="flex flex-wrap items-center justify-end gap-2">
              {actions}
              <Button type="submit" disabled={saving}>{saving && <LoaderCircle className="size-4 animate-spin" />}Guardar</Button>
            </div>}
          </form>
          {details}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
