import * as Dialog from '@radix-ui/react-dialog'
import { Plus, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { allNavigation } from './navigation'
import { Button } from '@/components/ui/button'

const commands = [
  ...allNavigation,
  { label: 'Nuevo proyecto', href: '/proyectos?nuevo=1', icon: Plus },
  { label: 'Nuevo cliente', href: '/clientes?nuevo=1', icon: Plus },
  { label: 'Nueva tarea', href: '/tareas?nuevo=1', icon: Plus },
]

export function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((current) => !current)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const results = useMemo(() => commands.filter((item) => item.label.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es'))), [query])

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { setOpen(next); if (!next) setQuery('') }}>
      <Dialog.Trigger asChild><Button variant="outline" className="h-9 w-full justify-between px-3 text-muted-foreground md:max-w-64"><span className="flex items-center gap-2"><Search className="size-4" />Buscar o ir a…</span><kbd className="hidden rounded border border-border px-1.5 py-0.5 text-[10px] sm:inline">Ctrl K</kbd></Button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-[15%] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-popover shadow-2xl focus:outline-none">
          <Dialog.Title className="sr-only">Paleta de comandos</Dialog.Title>
          <Dialog.Description className="sr-only">Busca una sección o una acción.</Dialog.Description>
          <div className="flex items-center border-b border-border px-4"><Search className="size-4 text-muted-foreground" /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar una sección…" className="h-13 flex-1 bg-transparent px-3 text-sm outline-none" /><Dialog.Close className="rounded p-1 text-muted-foreground hover:bg-muted" aria-label="Cerrar"><X className="size-4" /></Dialog.Close></div>
          <div className="max-h-80 overflow-y-auto p-2">
            {results.map((item) => <button key={item.href} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-muted focus:bg-muted focus:outline-none" onClick={() => { void navigate(item.href); setOpen(false) }}><item.icon className="size-4 text-muted-foreground" />{item.label}</button>)}
            {results.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No hay secciones coincidentes.</p>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
