import { createClient } from '@supabase/supabase-js'
import type { AppDatabase } from '@/lib/types/app-database'
import { getSupabaseServerUrl, getSupabaseServiceRoleKey } from '@/lib/supabase/config'

/**
 * Cliente Supabase com Service Role Key — bypassa RLS.
 * Usar APENAS em Server Actions/Server Components autenticados como admin BrandLegacy.
 * Nunca expor no client-side.
 */
export function createAdminClient() {
  const url = getSupabaseServerUrl()
  const serviceKey = getSupabaseServiceRoleKey()

  if (!url || !serviceKey) {
    throw new Error(
      'Configuração do Supabase Service Role ausente. ' +
      'Adicione SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local'
    )
  }

  return createClient<AppDatabase>(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}
