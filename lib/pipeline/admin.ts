// ═══════════════════════════════════════════════════════════════════════
// lib/pipeline/admin.ts — Typed Supabase admin client for pipeline block
// Replaces inline BroadClient casts scattered across linking.ts, flags.ts
// ═══════════════════════════════════════════════════════════════════════

import { createAdminClient } from '@/lib/supabase/admin'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AdminQuery = { from: (table: string) => any }

export function getAdmin(): AdminQuery {
  return createAdminClient() as unknown as AdminQuery
}
