import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ThemeContext, type Theme } from './theme-context'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    const stored = localStorage.getItem('projecthub:theme')
    return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system'
  })
  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      root.classList.toggle('dark', theme === 'dark' || (theme === 'system' && media.matches))
      root.style.colorScheme = root.classList.contains('dark') ? 'dark' : 'light'
    }
    apply()
    media.addEventListener('change', apply)
    localStorage.setItem('projecthub:theme', theme)
    return () => media.removeEventListener('change', apply)
  }, [theme])
  const value = useMemo(() => ({ theme, setTheme }), [theme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
