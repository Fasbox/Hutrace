import { DndContext, KeyboardSensor, PointerSensor, closestCorners, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Options, Select } from '@/features/workspace/components'
import { isOverdue, labelFor, priority, taskStatus, type Project, type Task } from '@/features/workspace/model'
import { cn } from '@/lib/utils'

type Move = (task: Task, status: string, before?: string | null) => void

function SortableTask({ task, project, open, move, order, disabled }: {
  task: Task; project?: Project | undefined; open: (id: string) => void; move: Move; order: Task[]; disabled: boolean
}) {
  const { setNodeRef, transform, transition, isDragging, attributes, listeners, setActivatorNodeRef } =
    useSortable({ id: task.id, data: { status: task.status }, disabled })
  const index = order.findIndex((entry) => entry.id === task.id)
  return (
    <article ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('relative rounded-md border border-border bg-card p-2.5', isDragging && 'z-10 opacity-70 ring-2 ring-ring')}>
      <div className="flex items-start gap-1">
        <button type="button" className="min-w-0 flex-1 break-all text-left text-sm font-medium hover:underline" onClick={() => open(task.id)}>{task.title}</button>
        <button type="button" {...attributes} {...listeners} ref={setActivatorNodeRef} className="grid size-8 shrink-0 touch-none place-items-center rounded text-muted-foreground hover:bg-muted" aria-label={`Arrastrar ${task.title}`} disabled={disabled}><GripVertical className="size-4" /></button>
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <Badge>{labelFor(priority, task.priority)}</Badge>
        {isOverdue(task) && <Badge tone="danger">Vencida</Badge>}
        {project && <span className="truncate text-xs text-muted-foreground">{project.name}</span>}
      </div>
      <div className="flex gap-1">
        <Select aria-label={`Estado de ${task.title}`} value={task.status} disabled={disabled} className="min-h-8 flex-1 px-1.5 py-0 text-xs"
          onChange={(event) => move(task, event.target.value)}><Options labels={taskStatus} /></Select>
        <Button type="button" variant="ghost" size="icon" className="size-8 min-h-8" aria-label={`Subir ${task.title}`} disabled={disabled || index < 1}
          onClick={() => move(task, task.status, order[index - 1]?.id)}><ArrowUp className="size-3" /></Button>
        <Button type="button" variant="ghost" size="icon" className="size-8 min-h-8" aria-label={`Bajar ${task.title}`} disabled={disabled || index < 0 || index + 1 >= order.length}
          onClick={() => move(task, task.status, order[index + 2]?.id)}><ArrowDown className="size-3" /></Button>
      </div>
    </article>
  )
}

function Column({ status, label, tasks, projects, open, move, disabled }: {
  status: string; label: string; tasks: Task[]; projects: Project[]; open: (id: string) => void; move: Move; disabled: boolean
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `column-${status}`, data: { status }, disabled })
  return (
    <section ref={setNodeRef} aria-label={label}
      className={cn('min-h-52 min-w-0 rounded-lg border border-border bg-muted/55 p-2', isOver && 'border-primary bg-primary/5')}>
      <h2 className="flex items-center justify-between gap-2 px-1 pb-2 text-sm font-semibold">{label}<span className="text-xs font-normal text-muted-foreground">{tasks.length}</span></h2>
      <SortableContext items={tasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
        <div className="grid gap-2">
          {tasks.map((task) => <SortableTask key={task.id} task={task} project={projects.find((entry) => entry.id === task.project_id)}
            order={tasks.filter((entry) => entry.project_id === task.project_id)} open={open} move={move} disabled={disabled} />)}
          {!tasks.length && <p className="rounded border border-dashed border-border p-3 text-xs text-muted-foreground">Sin tareas</p>}
        </div>
      </SortableContext>
    </section>
  )
}

export function Kanban({ tasks, projects, open, move, disabled }: {
  tasks: Task[]; projects: Project[]; open: (id: string) => void; move: Move; disabled: boolean
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))

  function onDrop({ active, over }: DragEndEvent) {
    const task = tasks.find((entry) => entry.id === active.id)
    const target = tasks.find((entry) => entry.id === over?.id)
    const status: unknown = over?.data.current?.status
    if (!task || !over || typeof status !== 'string' || task.id === over.id) return
    let anchor = target?.project_id === task.project_id ? target.id : undefined
    if (target && anchor && status === task.status) {
      const column = tasks.filter((entry) => entry.project_id === task.project_id && entry.status === status)
      const from = column.findIndex((entry) => entry.id === task.id)
      const to = column.findIndex((entry) => entry.id === target.id)
      if (from < to) anchor = column[to + 1]?.id
    }
    move(task, status, anchor)
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={onDrop}
      accessibility={{ screenReaderInstructions: { draggable: 'Pulsa espacio para tomar una tarea, usa las flechas para moverla, espacio para soltar o Escape para cancelar.' } }}>
      <div className="min-w-0 overflow-x-auto pb-3" tabIndex={0} aria-label="Tablero de tareas">
        <div className="grid min-w-[1440px] grid-cols-6 gap-2">
          {Object.entries(taskStatus).map(([key, label]) => (
            <Column key={key} status={key} label={label} tasks={tasks.filter((task) => task.status === key)}
              projects={projects} disabled={disabled} open={open} move={move} />
          ))}
        </div>
      </div>
    </DndContext>
  )
}
