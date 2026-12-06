import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { clientEnv, isSupabaseConfigured } from '@/lib/env'

let client: SupabaseClient | undefined

export function getSupabaseClient(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado. Revisa las variables VITE_SUPABASE_*')
  }
  client ??= createClient(clientEnv.VITE_SUPABASE_URL!, clientEnv.VITE_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
  })
  return client
}
