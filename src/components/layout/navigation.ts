import { Archive, CalendarDays, CheckSquare2, FileText, Files, Home, NotebookPen, Settings, Trash2, UserRound, type LucideIcon } from 'lucide-react'

export type NavigationItem = { label: string; href: string; icon: LucideIcon; phase: 0 | 1 | 2 | 3 | 4 }

export const primaryNavigation: NavigationItem[] = [
  { label: 'Inicio', href: '/inicio', icon: Home, phase: 3 },
  { label: 'Mis tareas', href: '/tareas', icon: CheckSquare2, phase: 1 },
  { label: 'Calendario', href: '/calendario', icon: CalendarDays, phase: 3 },
  { label: 'Notas rápidas', href: '/notas', icon: NotebookPen, phase: 3 },
  { label: 'Documentos', href: '/documentos', icon: FileText, phase: 2 },
  { label: 'Clientes', href: '/clientes', icon: UserRound, phase: 1 },
  { label: 'Archivos', href: '/archivos', icon: Files, phase: 2 },
]

export const secondaryNavigation: NavigationItem[] = [
  { label: 'Proyectos', href: '/proyectos', icon: Archive, phase: 1 },
  { label: 'Papelera', href: '/papelera', icon: Trash2, phase: 4 },
  { label: 'Configuración', href: '/configuracion', icon: Settings, phase: 0 },
]

export const allNavigation = [...primaryNavigation, ...secondaryNavigation]
