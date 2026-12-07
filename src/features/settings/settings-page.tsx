import { Button } from '@/components/ui/button'
import { Field, Options, PageHeader, Select } from '@/features/workspace/components'
import { BackupPanel } from '@/features/backup/backup-panel'
import { useAuth } from '@/features/auth/auth-context'
import { useTheme, type Theme } from './theme-context'

const themeLabels = { system: 'Automático', light: 'Claro', dark: 'Oscuro' }

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { user, signOut } = useAuth()
  return (
    <div className="max-w-lg">
      <PageHeader title="Configuración" />
      <div className="grid gap-5 rounded-lg border border-border p-4">
        <Field label="Apariencia"><Select value={theme} onChange={(event) => setTheme(event.target.value as Theme)}><Options labels={themeLabels} /></Select></Field>
        <BackupPanel />
        <div className="border-t border-border pt-4">
          <h2 className="font-medium">Tu cuenta</h2>
          <p className="mb-3 break-all text-sm text-muted-foreground">{user?.email}</p>
          <Button variant="outline" onClick={() => void signOut()}>Cerrar sesión</Button>
        </div>
      </div>
    </div>
  )
}
