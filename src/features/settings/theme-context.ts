import { createContext, useContext } from 'react'

export type Theme = 'light' | 'dark' | 'system'
export type ThemeContextValue = { theme: Theme; setTheme: (theme: Theme) => void }
export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme() {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme debe usarse dentro de ThemeProvider')
  return value
}
