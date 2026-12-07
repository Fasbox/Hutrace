import { CalendarDays, Clock, CheckSquare2, FileText, NotebookPen, FolderKanban, FolderOpen, Home, Settings, Trash2, UserRound, Wallet, type LucideIcon } from 'lucide-react'

export type NavigationItem = { label: string; href: string; icon: LucideIcon }

export const primaryNavigation: NavigationItem[] = [
  { label: 'Inicio', href: '/inicio', icon: Home },
  { label: 'Proyectos', href: '/proyectos', icon: FolderKanban },
  { label: 'Mis tareas', href: '/tareas', icon: CheckSquare2 },
  { label: 'Clientes', href: '/clientes', icon: UserRound },
  { label: 'Documentos', href: '/documentos', icon: FileText },
  { label: 'Notas', href: '/notas', icon: NotebookPen },
  { label: 'Calendario', href: '/calendario', icon: CalendarDays },
  { label: 'Tiempo', href: '/tiempo', icon: Clock },
  { label: 'Finanzas', href: '/finanzas', icon: Wallet },
  { label: 'Archivos', href: '/archivos', icon: FolderOpen },
  { label: 'Papelera', href: '/papelera', icon: Trash2 },
]

export const secondaryNavigation: NavigationItem[] = [
  { label: 'Configuración', href: '/configuracion', icon: Settings },
]

export const allNavigation = [...primaryNavigation, ...secondaryNavigation]
