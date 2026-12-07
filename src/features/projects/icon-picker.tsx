import { useState } from 'react'
import { cn } from '@/lib/utils'

const projectIcons = ['📁', '🚀', '💼', '🎨', '💻', '📱', '🌐', '🛒', '📈', '📊', '📣', '🎯', '🧩', '🛠️', '🔧', '📚', '📝', '🎬', '📷', '🎵', '🏠', '🏢', '⚙️', '🔒', '💡', '⭐', '❤️', '🔥', '🌱', '✈️']

/** Selector de iconos: guarda el emoji elegido en un campo oculto llamado `name`. */
export function IconPicker({ name, defaultValue, className }: { name: string; defaultValue?: string | null | undefined; className?: string | undefined }) {
  const [value, setValue] = useState(defaultValue ?? '')
  const options = value && !projectIcons.includes(value) ? [value, ...projectIcons] : projectIcons
  return (
    <fieldset className={cn('grid min-w-0 gap-1.5', className)}>
      <legend className="mb-1.5 text-sm font-medium">Icono</legend>
      <input type="hidden" name={name} value={value} />
      <div className="flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={value === ''} onClick={() => setValue('')}
          className={cn('min-h-10 rounded-md border px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring', value === '' ? 'border-primary bg-primary/10 font-medium' : 'border-border text-muted-foreground hover:bg-muted')}>
          Ninguno
        </button>
        {options.map((icon) => (
          <button key={icon} type="button" aria-label={'Icono ' + icon} aria-pressed={value === icon} onClick={() => setValue(icon)}
            className={cn('grid size-10 place-items-center rounded-md border text-lg focus-visible:outline-2 focus-visible:outline-ring', value === icon ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted')}>
            {icon}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
