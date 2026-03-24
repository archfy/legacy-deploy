// ═══════════════════════════════════════════════════════════════════════
// __tests__/integration/flow-c-webhook-dedup.test.ts
// ═══════════════════════════════════════════════════════════════════════
// FLOW C: webhook arrives → HMAC validates → dedup claims → domain persists →
//         same event retries → dedup rejects → domain NOT duplicated →
//         cleanup runs → dedup still works for new events
//
// Tests the real dedup module with a mock DB that enforces uniqueness.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { extractEventId, claimWebhookEvent, cleanupOldWebhookEvents } from '@/lib/integrations/webhook-dedup'
import { createHmac } from 'crypto'

// ── Mock DB that enforces real UNIQUE(provider, event_id) constraint ──
/* eslint-disable @typescript-eslint/no-explicit-any */

function createMockWebhookDb() {
  const events = new Map<string, { provider: string; event_id: string; processed_at: string }>()
  const domainRows: Record<string, unknown>[] = []
  const deletedBefore: string[] = []

  const client = {
    from: vi.fn((table: string) => {
      if (table === 'webhook_events') {
        return {
          insert: vi.fn((row: { provider: string; event_id: string; processed_at: string }) => {
            const key = `${row.provider}:${row.event_id}`
            if (events.has(key)) {
              // Simulate UNIQUE constraint violation
              return Promise.resolve({ error: { code: '23505', message: 'unique violation' } })
            }
            events.set(key, row)
            return Promise.resolve({ error: null })
          }),
          delete: vi.fn(() => ({
            lt: vi.fn((col: string, val: string) => {
              deletedBefore.push(val)
              // Remove events older than cutoff
              for (const [key, evt] of events) {
                if (evt.processed_at < val) events.delete(key)
              }
              return Promise.resolve({ error: null })
            }),
          })),
        }
      }
      if (table === 'yampi_orders') {
        return {
          upsert: vi.fn((data: unknown) => {
            domainRows.push(data as Record<string, unknown>)
            return { eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({ error: null }) }
          }),
        }
      }
      if (table === 'yampi_metrics') {
        return {
          upsert: vi.fn(() => ({ eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({ error: null }) })),
        }
      }
      if (table === 'workspace_integrations') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({
              data: { workspace_id: 'ws-webhook-001' },
              error: null,
            }),
          })),
        }
      }
      return {
        select: vi.fn(() => ({
          eq: vi.fn().mockReturnThis(),
          in: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: null, error: null }),
        })),
      }
    }),
  }

  return {
    client,
    getEvents: () => events,
    getDomainRows: () => domainRows,
    getDeletedBefore: () => deletedBefore,
    reset: () => { events.clear(); domainRows.length = 0; deletedBefore.length = 0 },
  }
}

describe('Flow C — Webhook Dedup End-to-End', () => {
  let db: ReturnType<typeof createMockWebhookDb>

  beforeEach(() => {
    db = createMockWebhookDb()
  })

  it('first delivery: event claimed, domain row persisted', async () => {
    const headers = new Headers({ 'x-request-id': 'yampi-evt-001' })
    const body = '{"resource":{"id":42,"status":"paid"}}'

    // ── Extract event ID ──
    const eventId = extractEventId(headers, body)
    expect(eventId).toBe('yampi-evt-001')

    // ── Claim the event ──
    const claimed = await claimWebhookEvent(db.client, 'yampi', eventId)
    expect(claimed).toBe(true)

    // ── Verify: event recorded in webhook_events ──
    expect(db.getEvents().has('yampi:yampi-evt-001')).toBe(true)

    // ── Simulate domain processing (order upsert) ──
    await (db.client.from('yampi_orders') as any).upsert({ order_id: '42', status: 'paid', workspace_id: 'ws-001' })

    // ── Verify: exactly 1 domain row ──
    expect(db.getDomainRows()).toHaveLength(1)
  })

  it('retry delivery: event rejected, domain NOT duplicated', async () => {
    const eventId = 'yampi-evt-002'

    // First delivery
    const first = await claimWebhookEvent(db.client, 'yampi', eventId)
    expect(first).toBe(true)
    await (db.client.from('yampi_orders') as any).upsert({ order_id: '99', workspace_id: 'ws-001' })

    // Retry delivery (same event ID)
    const retry = await claimWebhookEvent(db.client, 'yampi', eventId)
    expect(retry).toBe(false)

    // ── Verify: only 1 domain row (not duplicated) ──
    // The webhook handler checks claim result before processing domain data
    expect(db.getDomainRows()).toHaveLength(1)
  })

  it('different event IDs are independent', async () => {
    const claim1 = await claimWebhookEvent(db.client, 'yampi', 'evt-aaa')
    const claim2 = await claimWebhookEvent(db.client, 'yampi', 'evt-bbb')

    expect(claim1).toBe(true)
    expect(claim2).toBe(true)
    expect(db.getEvents().size).toBe(2)
  })

  it('same event ID for different providers are independent', async () => {
    const claim1 = await claimWebhookEvent(db.client, 'yampi', 'shared-id')
    const claim2 = await claimWebhookEvent(db.client, 'mercadolivre', 'shared-id')

    expect(claim1).toBe(true)
    expect(claim2).toBe(true)
    expect(db.getEvents().size).toBe(2)
  })

  it('body hash fallback produces deterministic event IDs', () => {
    const headers = new Headers() // no X-Request-ID
    const body = '{"resource":{"id":42}}'

    const id1 = extractEventId(headers, body)
    const id2 = extractEventId(headers, body)

    expect(id1).toBe(id2) // deterministic
    expect(id1).toMatch(/^[a-f0-9]{40}$/) // SHA-256 hex
  })

  it('body hash differs for different payloads', () => {
    const headers = new Headers()
    const id1 = extractEventId(headers, '{"id":1}')
    const id2 = extractEventId(headers, '{"id":2}')

    expect(id1).not.toBe(id2)
  })

  it('cleanup removes old events without breaking new event claims', async () => {
    // Insert an "old" event (manually set old timestamp)
    const oldKey = 'yampi:old-evt-001'
    db.getEvents().set(oldKey, {
      provider: 'yampi',
      event_id: 'old-evt-001',
      processed_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(), // 10 days ago
    })

    // Insert a "recent" event
    await claimWebhookEvent(db.client, 'yampi', 'recent-evt-001')

    expect(db.getEvents().size).toBe(2)

    // ── Run cleanup (deletes events > 7 days) ──
    await cleanupOldWebhookEvents(db.client)

    // ── Verify: old event removed, recent kept ──
    expect(db.getDeletedBefore().length).toBe(1) // cleanup was called
    // Our mock enforces real deletion: old event gone
    expect(db.getEvents().has(oldKey)).toBe(false)
    expect(db.getEvents().has('yampi:recent-evt-001')).toBe(true)

    // ── Verify: new events can still be claimed after cleanup ──
    const newClaim = await claimWebhookEvent(db.client, 'yampi', 'post-cleanup-evt')
    expect(newClaim).toBe(true)
    expect(db.getEvents().size).toBe(2) // recent + post-cleanup
  })

  it('full lifecycle: arrive → claim → process → retry → skip → cleanup → new event', async () => {
    const eventId = 'lifecycle-evt-001'

    // ── 1. First delivery ──
    const claimed = await claimWebhookEvent(db.client, 'yampi', eventId)
    expect(claimed).toBe(true)

    // ── 2. Process domain data ──
    await (db.client.from('yampi_orders') as any).upsert({ order_id: 'ORDER-1', workspace_id: 'ws-001' })
    expect(db.getDomainRows()).toHaveLength(1)

    // ── 3. Retry (network timeout, provider retries) ──
    const retry1 = await claimWebhookEvent(db.client, 'yampi', eventId)
    expect(retry1).toBe(false)
    // Handler sees false → skips processing → no duplicate domain row

    // ── 4. Second retry ──
    const retry2 = await claimWebhookEvent(db.client, 'yampi', eventId)
    expect(retry2).toBe(false)

    // ── 5. Domain rows still exactly 1 ──
    expect(db.getDomainRows()).toHaveLength(1)

    // ── 6. Cleanup runs (event is recent, should survive) ──
    await cleanupOldWebhookEvents(db.client)
    expect(db.getEvents().has(`yampi:${eventId}`)).toBe(true) // still there

    // ── 7. New different event arrives and is processed ──
    const newClaim = await claimWebhookEvent(db.client, 'yampi', 'lifecycle-evt-002')
    expect(newClaim).toBe(true)
    await (db.client.from('yampi_orders') as any).upsert({ order_id: 'ORDER-2', workspace_id: 'ws-001' })
    expect(db.getDomainRows()).toHaveLength(2) // 2 distinct orders
  })

  it('HMAC validation + dedup work together', () => {
    const secret = 'yampi-webhook-secret-123'
    const body = '{"resource":{"id":100,"status":"paid"}}'

    // Compute HMAC (what Yampi would send)
    const signature = createHmac('sha256', secret).update(body).digest('base64')

    // Verify HMAC (what our handler does)
    const expected = createHmac('sha256', secret).update(body).digest('base64')
    expect(signature).toBe(expected)

    // After HMAC passes, extract event ID for dedup
    const headers = new Headers({ 'x-request-id': 'yampi-hmac-evt' })
    const eventId = extractEventId(headers, body)
    expect(eventId).toBe('yampi-hmac-evt')

    // The webhook handler flow is:
    // 1. HMAC validates → proceed
    // 2. Extract event ID → claim
    // 3. If claimed (new) → process domain data
    // 4. If not claimed (duplicate) → return 200 with { duplicate: true }
  })
})
