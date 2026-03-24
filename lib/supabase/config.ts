import { env } from '@/lib/env'

export function getSupabaseServerUrl() {
  return env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL
}

export function getSupabaseAnonKey() {
  return env.NEXT_PUBLIC_SUPABASE_ANON_KEY
}

export function getSupabaseServiceRoleKey() {
  return env.SUPABASE_SERVICE_ROLE_KEY
}
