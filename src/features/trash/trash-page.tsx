import { RotateCcw, Trash2 } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { activityTime } from '@/features/productivity/format'
import { Badge, Empty, LoadFailure, PageHeader } from '@/features/workspace/components'
import { projectsQuery } from '@/features/workspace/repository'
import { useChange } from '@/features/workspace/use-change'
import { purgeItem, refreshKeys, restoreItem, trashKinds, trashLabels, trashQuery, type TrashItem } from './trash-repository'

export default function TrashPage() {
  const trash = useQuery(trashQuery)
  const projects = useQuery(projectsQuery)
  const change = useChange()
  const names = new Map(projects.data?.map((project) => [project.id, project.name]))

  function purge(item: TrashItem) {
    const extra = item.kind === 'project' ? ' Se eliminarán también sus tareas, documentos, archivos, bitácora, recursos, eventos y tiempo.' : ''
    if (window.confirm('¿Eliminar definitivamente «' + item.title + '»?' + extra + ' Esta acción no se puede deshacer.')) {
      change.act(() => purgeItem(item), refreshKeys)
    }
  }

  return <div>
    <PageHeader title="Papelera" detail="Restaura elementos o elimínalos definitivamente. Nada se borra de forma automática." />
    {trash.isPending && <RouteSkeleton />}
    {trash.isError && <LoadFailure retry={() => void trash.refetch()} />}
    {trash.isSuccess && (trash.data.length === 0 ? <Empty title="La papelera está vacía" /> : <div className="grid gap-6">
      {trashKinds.map((kind) => {
        const items = trash.data.filter((item) => item.kind === kind)
        if (!items.length) return null
        return <section key={kind} aria-label={trashLabels[kind]}>
          <h2 className="mb-2 font-semibold">{trashLabels[kind]} <span className="text-sm font-normal text-muted-foreground">({items.length})</span></h2>
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {items.map((item) => <li key={item.kind + item.id} className="flex flex-wrap items-center gap-3 px-3 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{item.title}</p>
                <p className="text-xs text-muted-foreground">
                  {item.projectId && names.get(item.projectId) ? names.get(item.projectId) + ' · ' : ''}
                  Eliminado {activityTime.format(new Date(item.deletedAt))}
                </p>
              </div>
              {item.detail && <Badge>{item.detail}</Badge>}
              <Button variant="outline" size="sm" disabled={change.busy} aria-label={'Restaurar ' + item.title}
                onClick={() => change.act(() => restoreItem(item), refreshKeys)}><RotateCcw className="size-4" />Restaurar</Button>
              <Button variant="ghost" size="sm" disabled={change.busy} aria-label={'Eliminar definitivamente ' + item.title}
                onClick={() => purge(item)}><Trash2 className="size-4 text-destructive" />Eliminar</Button>
            </li>)}
          </ul>
        </section>
      })}
    </div>)}
  </div>
}
