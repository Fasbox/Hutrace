import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AuthContext } from './auth-context'
import { isSupabaseConfigured } from '@/lib/env'
import { queryClient } from '@/lib/query/client'
import { getSupabaseClient } from '@/lib/supabase/client'

function clearPrivateDrafts() {
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index)
    if (key?.startsWith('projecthub:draft:')) localStorage.removeItem(key)
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [isAuthorized, setIsAuthorized] = useState(false)
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured)
  const [error, setError] = useState<string | null>(isSupabaseConfigured ? null : 'El inicio de sesión no está disponible en este momento.')

  useEffect(() => {
    if (!isSupabaseConfigured) return
    const supabase = getSupabaseClient()
    let pending: ReturnType<typeof setTimeout> | undefined
    let version = 0

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const requestVersion = ++version
      clearTimeout(pending)
      setSession(nextSession)
      setIsAuthorized(false)
      setError(null)
      setIsLoading(Boolean(nextSession))
      if (!nextSession) {
        queryClient.clear()
        return
      }

      async function verifyAuthorization() {
        try {
          const result = await supabase.rpc('is_authorized_owner')
          if (requestVersion !== version) return
          if (result.error) throw new Error('No pudimos comprobar tu acceso.')

          const authorized = result.data === true
          setIsAuthorized(authorized)
          setError(authorized ? null : 'Esta cuenta no tiene acceso a Hutrace.')
        } catch {
          if (requestVersion === version) setError('No pudimos comprobar tu acceso. Intenta iniciar sesión otra vez.')
        } finally {
          if (requestVersion === version) setIsLoading(false)
        }
      }

      // Inicia el RPC después de que Auth libere el bloqueo de la sesión.
      pending = setTimeout(() => void verifyAuthorization(), 0)
    })

    return () => {
      version += 1
      clearTimeout(pending)
      listener.subscription.unsubscribe()
    }
  }, [])

  const signInWithGoogle = useCallback(async () => {
    setError(null)
    const { error: oauthError } = await getSupabaseClient().auth.signInWithOAuth({
      provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
    if (oauthError) setError('No fue posible iniciar sesión con Google.')
  }, [])

  const signOut = useCallback(async () => {
    clearPrivateDrafts()
    if (isSupabaseConfigured) await getSupabaseClient().auth.signOut({ scope: 'local' })
    setSession(null)
    setIsAuthorized(false)
  }, [])

  const value = useMemo(() => ({ session, user: session?.user ?? null, isAuthorized, isLoading, error, signInWithGoogle, signOut }), [session, isAuthorized, isLoading, error, signInWithGoogle, signOut])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
