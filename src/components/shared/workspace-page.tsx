import { useParams } from 'react-router-dom'
import { allNavigation } from '@/components/layout/navigation'

export default function WorkspacePage() {
  const { section } = useParams()
  const item = allNavigation.find((entry) => entry.href === `/${section}`)
  const title = item?.label ?? 'Sección'
  const phase = item?.phase ?? 1
  return (
    <div className="space-y-7">
      <header className="space-y-2"><h1 className="text-3xl font-semibold tracking-tight">{title}</h1><p className="text-muted-foreground">La ruta y el espacio de trabajo responsive están preparados; la funcionalidad de este módulo pertenece a la Fase {phase}.</p></header>
      <section className="grid min-h-72 place-items-center rounded-xl border border-dashed border-border p-8 text-center"><div className="max-w-md"><p className="text-sm font-medium">Sin funcionalidad simulada</p><p className="mt-2 text-sm leading-6 text-muted-foreground">No se presentan datos de ejemplo ni acciones inoperantes. El módulo se implementará y verificará en su fase correspondiente.</p></div></section>
    </div>
  )
}
