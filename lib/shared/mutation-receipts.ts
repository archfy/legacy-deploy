// ═══════════════════════════════════════════════════════════════════════
// lib/shared/mutation-receipts.ts
// Server-side idempotency via mutation_receipts table.
// Every mutation route calls checkReceipt() before executing.
// If a receipt exists and hasn't expired → return cached response (replay).
// After successful execution → recordReceipt() persists the result.
// ═══════════════════════════════════════════════════════════════════════

import { createAdminClient } from '@/lib/supabase/admin'

export type ReceiptCheck = {
  isReplay: true
  operation_id: string
  response_data: unknown
} | {
  isReplay: false
}

/**
 * Deterministic content hash for idempotency.
 * Same payload → same hash → same receipt key.
 */
export function serverContentHash(data: unknown): string {
  const str = JSON.stringify(data, Object.keys(data as Record<string, unknown>).sort())
  let h = 0
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0
  }
  return Math.abs(h).toString(36)
}

/**
 * Check if this exact mutation was already executed (within TTL).
 * Returns cached response if replay, or { isReplay: false } if new.
 */
export async function checkReceipt(
  workspaceId: string,
  domain: string,
  action: string,
  contentHash: string,
): Promise<ReceiptCheck> {
  try {
    const db = createAdminClient()
    const { data } = await db
      .from('mutation_receipts')
      .select('operation_id, response_data, status')
      .eq('workspace_id', workspaceId)
      .eq('domain', domain)
      .eq('action', action)
      .eq('content_hash', contentHash)
      .gt('expires_at', new Date().toISOString())
      .eq('status', 'succeeded')
      .limit(1)
      .single()

    if (data) {
      return { isReplay: true, operation_id: data.operation_id, response_data: data.response_data }
    }
    return { isReplay: false }
  } catch {
    // Table might not exist yet, or query failed — treat as non-replay
    return { isReplay: false }
  }
}

/**
 * Record a successful mutation receipt for future replay detection.
 * Uses upsert to handle race conditions (two tabs submitting simultaneously).
 */
export async function recordReceipt(
  workspaceId: string,
  domain: string,
  action: string,
  operationId: string,
  contentHash: string,
  responseData: unknown,
  ttlMinutes = 5,
): Promise<void> {
  try {
    const db = createAdminClient()
    const expiresAt = new Date(Date.now() + ttlMinutes * 60_000).toISOString()

    await db
      .from('mutation_receipts')
      .upsert({
        workspace_id: workspaceId,
        domain,
        action,
        operation_id: operationId,
        content_hash: contentHash,
        status: 'succeeded',
        response_data: responseData,
        expires_at: expiresAt,
      }, {
        onConflict: 'workspace_id,domain,action,content_hash',
      })
  } catch {
    // Receipt persistence is best-effort — don't fail the mutation
  }
}

/**
 * Clean up expired receipts. Call periodically (e.g., from cron).
 */
export async function cleanExpiredReceipts(): Promise<number> {
  try {
    const db = createAdminClient()
    const { count } = await db
      .from('mutation_receipts')
      .delete({ count: 'exact' })
      .lt('expires_at', new Date().toISOString())
    return count ?? 0
  } catch {
    return 0
  }
}
