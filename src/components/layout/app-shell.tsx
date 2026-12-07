import { ChevronLeft, ChevronRight, LogOut, Menu, Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { AlertsButton } from '@/features/alerts/alerts-button'
import { CommandPalette } from './command-palette'
import { allNavigation, primaryNavigation, secondaryNavigation, type NavigationItem } from './navigation'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/auth-context'
import { useTheme } from '@/features/settings/theme-context'
import { cn } from '@/lib/utils'

function NavigationLink({ item, collapsed = false }: { item: NavigationItem; collapsed?: boolean }) {
  return <NavLink to={item.href} title={collapsed ? item.label : undefined} className={({ isActive }) => cn('flex min-h-10 items-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground', isActive && 'bg-muted text-foreground', collapsed && 'justify-center px-0')}><item.icon className="size-[18px] shrink-0" /><span className={cn(collapsed && 'sr-only')}>{item.label}</span></NavLink>
}

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user, signOut } = useAuth()
  const { theme, setTheme } = useTheme()
  const location = useLocation()
  const current = allNavigation.find((item) => location.pathname === item.href || location.pathname.startsWith(item.href + '/'))

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <aside className={cn('fixed inset-y-0 left-0 z-30 hidden border-r border-border bg-sidebar transition-[width] md:flex md:flex-col', collapsed ? 'w-[72px]' : 'w-64')}>
        <div className={cn('flex h-15 items-center border-b border-border px-4', collapsed ? 'justify-center' : 'justify-between')}><NavLink to="/inicio" className="flex items-center gap-2.5" aria-label="Inicio de Hutrace"><span className="grid size-8 place-items-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">H</span>{!collapsed && <span className="font-semibold">Hutrace</span>}</NavLink>{!collapsed && <Button size="icon" variant="ghost" className="size-8" onClick={() => setCollapsed(true)} aria-label="Contraer barra"><ChevronLeft className="size-4" /></Button>}</div>
        <nav className="flex-1 space-y-5 overflow-y-auto p-3" aria-label="Navegación principal"><div className="space-y-1">{primaryNavigation.map((item) => <NavigationLink key={item.href} item={item} collapsed={collapsed} />)}</div><div className="border-t border-border pt-4"><div className="space-y-1">{secondaryNavigation.map((item) => <NavigationLink key={item.href} item={item} collapsed={collapsed} />)}</div></div></nav>
        <div className="border-t border-border p-3">{collapsed ? <Button size="icon" variant="ghost" onClick={() => setCollapsed(false)} aria-label="Expandir barra"><ChevronRight className="size-4" /></Button> : <div className="flex items-center gap-3 rounded-lg px-2 py-2"><div className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">{user?.email?.slice(0, 2).toUpperCase() ?? 'H'}</div><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium">Mi cuenta</p><p className="truncate text-[11px] text-muted-foreground">{user?.email}</p></div><Button size="icon" variant="ghost" className="size-8" onClick={() => void signOut()} aria-label="Cerrar sesión"><LogOut className="size-4" /></Button></div>}</div>
      </aside>

      {mobileOpen && <button className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setMobileOpen(false)} aria-label="Cerrar menú" />}
      <aside inert={!mobileOpen} className={cn('fixed inset-y-0 left-0 z-50 w-[min(84vw,300px)] border-r border-border bg-sidebar p-3 transition-transform md:hidden', mobileOpen ? 'translate-x-0' : '-translate-x-full')}><div className="mb-4 flex h-12 items-center justify-between px-2"><span className="font-semibold">Hutrace</span><Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)} aria-label="Cerrar menú"><ChevronLeft /></Button></div><nav className="space-y-1" onClick={() => setMobileOpen(false)}>{allNavigation.map((item) => <NavigationLink key={item.href} item={item} />)}</nav></aside>

      <div className={cn('transition-[padding] md:pl-64', collapsed && 'md:pl-[72px]')}>
        <header className="sticky top-0 z-20 flex h-15 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur md:px-6"><Button size="icon" variant="ghost" className="md:hidden" onClick={() => setMobileOpen(true)} aria-label="Abrir menú"><Menu className="size-5" /></Button><div className="hidden min-w-28 text-sm text-muted-foreground sm:block">Hutrace <span className="px-1">/</span> <strong className="font-medium text-foreground">{current?.label ?? 'Inicio'}</strong></div><div className="flex flex-1 justify-center"><CommandPalette /></div><AlertsButton /><Button size="icon" variant="ghost" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Cambiar tema">{theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}</Button></header>
        <main className="mx-auto min-h-[calc(100dvh-60px)] max-w-[1600px] px-4 py-6 pb-24 sm:px-6 md:pb-8 lg:px-10"><Outlet /></main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-background/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Navegación móvil">{primaryNavigation.slice(0, 4).map((item) => <NavLink key={item.href} to={item.href} className={({ isActive }) => cn('flex min-h-16 flex-col items-center justify-center gap-1 text-[10px] text-muted-foreground', isActive && 'text-primary')}><item.icon className="size-5" /><span>{item.label}</span></NavLink>)}<button className="flex min-h-16 flex-col items-center justify-center gap-1 text-[10px] text-muted-foreground" onClick={() => setMobileOpen(true)}><Menu className="size-5" />Más</button></nav>
    </div>
  )
}
