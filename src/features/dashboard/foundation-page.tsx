import { Database, KeyRound, LayoutDashboard, ShieldCheck } from 'lucide-react'
import { useAuth } from '@/features/auth/auth-context'

const today = new Intl.DateTimeFormat('es-CO', { dateStyle: 'full', timeZone: 'America/Bogota' }).format(new Date())

const foundations = [
  { icon: KeyRound, label: 'Identidad', detail: 'Google OAuth con sesión PKCE persistente' },
  { icon: ShieldCheck, label: 'Autorización', detail: 'Propietario único validado mediante RLS' },
  { icon: Database, label: 'Datos', detail: 'PostgreSQL y migraciones versionadas' },
  { icon: LayoutDashboard, label: 'Interfaz', detail: 'Layout responsive y sistema de diseño' },
]

export default function FoundationPage() {
  const { user } = useAuth()
  return (
    <div className="space-y-8">
      <header className="space-y-2"><p className="text-sm text-muted-foreground">{today}</p><h1 className="text-3xl font-semibold tracking-tight">Hola, {user?.user_metadata.full_name ?? 'propietario'}</h1><p className="max-w-2xl text-muted-foreground">La base privada de ProjectHub está conectada. Los módulos operativos se habilitan de forma incremental y sin datos simulados.</p></header>
      <section aria-labelledby="foundation-title"><div className="mb-4 flex items-center justify-between"><h2 id="foundation-title" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Fundamentos activos</h2><span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">Fase 0</span></div><div className="grid border-y border-border sm:grid-cols-2 xl:grid-cols-4">{foundations.map((item) => <article key={item.label} className="border-b border-border p-5 last:border-b-0 sm:[&:nth-child(odd)]:border-r sm:[&:nth-last-child(-n+2)]:border-b-0 xl:border-b-0 xl:border-r xl:last:border-r-0"><item.icon className="mb-5 size-5 text-primary" /><h3 className="font-medium">{item.label}</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">{item.detail}</p></article>)}</div></section>
      <section className="rounded-xl border border-dashed border-border p-8 text-center"><h2 className="font-medium">El dashboard de datos llega en la Fase 3</h2><p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Esta pantalla no muestra contadores ficticios. Cuando existan clientes, proyectos y tareas reales, el dashboard consultará exclusivamente la base autorizada.</p></section>
    </div>
  )
}
