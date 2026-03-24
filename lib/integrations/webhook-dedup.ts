// ═══════════════════════════════════════════════════════════════════════
// lib/integrations/webhook-dedup.ts
// ═══════════════════════════════════════════════════════════════════════
// Webhook replay protection via DB-based deduplication.
// Uses webhook_events table to track processed event IDs.
// Prevents duplicate processing from webhook retries.
// ═══════════════════════════════════════════════════════════════════════

import { createHmac } from 'crypto'
import { INT_DEDUP_001_CLAIM_FAILED } from './errors'
import { logIntegration } from './observability'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySupabaseClient = { from: (table: string) => any }

/**
 * Extract or generate a unique event ID for dedup.
 * Checks headers first (X-Request-ID, X-Webhook-ID), falls back to payload hash.
 */
export function extractEventId(headers: Headers, rawBody: string): string {
  const requestId = headers.get('x-request-id')
    ?? headers.get('x-webhook-id')
    ?? headers.get('x-idempotency-key')

  if (requestId) return requestId

  // Fallback: SHA-256 of the raw body (deterministic for identical payloads)
  return createHmac('sha256', 'webhook-dedup').update(rawBody).digest('hex').slice(0, 40)
}

/**
 * Check if a webhook event has already been processed.
 * Returns true if the event is new (should be processed).
 * Returns false if it's a duplicate (should be skipped).
 *
 * Uses INSERT with unique constraint — if insert succeeds, it's new.
 * If it fails with conflict, it's a duplicate.
 */
export async function claimWebhookEvent(
  supabase: AnySupabaseClient,
  provider: string,
  eventId: string,
): Promise<boolean> {
  const { error } = await supabase
    .from('webhook_events')
    .insert({
      provider,
      event_id: eventId,
      processed_at: new Date().toISOString(),
    })

  if (error) {
    if (error.code === '23505') {
      // Unique constraint violation = already processed (normal duplicate)
      return false
    }
    // Non-duplicate DB error — log as INT-DEDUP-001
    logIntegration('webhook_dedup_error', {
      level: 'error',
      provider,
      code: INT_DEDUP_001_CLAIM_FAILED.code,
      message: `${INT_DEDUP_001_CLAIM_FAILED.opsMessage}: ${error.message ?? JSON.stringify(error)}`,
      data: { event_id: eventId },
    })
    return false
  }

  return true
}

/**
 * Clean up old webhook events (call from cron, e.g. daily).
 * Keeps events for 7 days to handle late retries.
 */
export async function cleanupOldWebhookEvents(supabase: AnySupabaseClient): Promise<void> {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - 7)

  await supabase
    .from('webhook_events')
    .delete()
    .lt('processed_at', cutoff.toISOString())
}
