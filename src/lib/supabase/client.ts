import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { clientEnv, isSupabaseConfigured } from '@/lib/env'
import type { Database } from '@/types/database.generated'

let client: SupabaseClient<Database> | undefined

export function getSupabaseClient(): SupabaseClient<Database> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado. Revisa las variables VITE_SUPABASE_*')
  }
  client ??= createClient<Database>(clientEnv.VITE_SUPABASE_URL!, clientEnv.VITE_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
  })
  return client
}
