import { z } from 'zod'

const clientEnvSchema = z.object({
  VITE_SUPABASE_URL: z.url().optional(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(20).optional(),
})

const parsed = clientEnvSchema.safeParse(import.meta.env)

export const clientEnv = parsed.success ? parsed.data : {}
export const isSupabaseConfigured = Boolean(
  clientEnv.VITE_SUPABASE_URL && clientEnv.VITE_SUPABASE_PUBLISHABLE_KEY,
)
