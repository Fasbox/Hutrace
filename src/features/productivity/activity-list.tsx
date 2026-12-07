import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { RouteSkeleton } from '@/components/shared/route-skeleton'
import { Empty, LoadFailure } from '@/features/workspace/components'
import { activityQuery } from './repository'
import { activityTime } from './format'

const actions: Record<string, string> = {
  created: 'Creación', updated: 'Actualización', edited: 'Edición', trashed: 'Envío a la papelera',
  restored: 'Restauración', status_changed: 'Cambio de estado', archive_changed: 'Cambio de archivo',
}
const entityNames: Record<string, string> = {
  project: 'Proyecto', task: 'Tarea', document: 'Documento', note: 'Nota',
  journal: 'Bitácora', event: 'Evento', file: 'Archivo', resource: 'Recurso',
}

function activityHref(kind: string, id: string, project: string | null) {
  if (kind === 'project') return '/proyectos/' + id
  if (kind === 'task') return project ? '/proyectos/' + project + '?panel=tareas&tarea=' + id : '/tareas?tarea=' + id
  if (kind === 'document' || kind === 'note') return (kind === 'note' ? '/notas' : '/documentos') + '?doc=' + id
  if (kind === 'file') return '/archivos?archivo=' + id
  if (kind === 'event') return '/calendario?evento=' + id
  if (kind === 'journal' && project) return '/proyectos/' + project + '?panel=bitacora&entrada=' + id
  if (kind === 'resource' && project) return '/proyectos/' + project + '?panel=recursos'
}

export function ActivityList({ project, limit = 8 }: { project?: string; limit?: number }) {
  const logs = useQuery(activityQuery(project))
  if (logs.isPending) return <RouteSkeleton />
  if (logs.isError) return <LoadFailure retry={() => void logs.refetch()} />
  if (!logs.data.length) return <Empty title="Aún no hay actividad registrada" />
  return <ul className="divide-y divide-border rounded-lg border border-border bg-card">
    {logs.data.slice(0, limit).map((log) => {
      const title = (entityNames[log.entity_type] ?? 'Elemento') + ' · ' + (actions[log.action] ?? 'Actualización')
      const href = log.entity_id && log.action !== 'trashed' ? activityHref(log.entity_type, log.entity_id, log.project_id) : undefined
      return <li key={log.id} className="flex flex-wrap items-center justify-between gap-1 px-3 py-2.5 text-sm">
        {href ? <Link to={href} className="font-medium text-primary hover:underline">{title}</Link> : <span>{title}</span>}
        <time className="text-xs text-muted-foreground" dateTime={log.created_at}>{activityTime.format(new Date(log.created_at))}</time>
      </li>
    })}
  </ul>
}
