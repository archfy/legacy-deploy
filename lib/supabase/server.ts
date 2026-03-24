import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { AppDatabase } from '@/lib/types/app-database'
import { getSupabaseAnonKey, getSupabaseServerUrl } from '@/lib/supabase/config'

export async function createClient() {
  const cookieStore = await cookies()
  const supabaseUrl = getSupabaseServerUrl()
  const anonKey = getSupabaseAnonKey()

  if (!supabaseUrl || !anonKey) {
    throw new Error('Supabase server configuration is missing.')
  }

  return createServerClient<AppDatabase>(
    supabaseUrl,
    anonKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // setAll pode ser chamado em Server Components (read-only)
            // O middleware cuida de atualizar os cookies de sessão
          }
        },
      },
    }
  )
}
