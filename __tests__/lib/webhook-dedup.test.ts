import { describe, it, expect, vi } from 'vitest'
import { extractEventId, claimWebhookEvent, cleanupOldWebhookEvents } from '@/lib/integrations/webhook-dedup'

// ── extractEventId ──

describe('webhook-dedup — extractEventId', () => {
  it('returns X-Request-ID header when present', () => {
    const headers = new Headers({ 'x-request-id': 'req-abc-123' })
    expect(extractEventId(headers, '{"any":"body"}')).toBe('req-abc-123')
  })

  it('returns X-Webhook-ID header when present', () => {
    const headers = new Headers({ 'x-webhook-id': 'wh-456' })
    expect(extractEventId(headers, '{}')).toBe('wh-456')
  })

  it('returns X-Idempotency-Key header when present', () => {
    const headers = new Headers({ 'x-idempotency-key': 'idem-789' })
    expect(extractEventId(headers, '{}')).toBe('idem-789')
  })

  it('prefers X-Request-ID over X-Webhook-ID', () => {
    const headers = new Headers({
      'x-request-id': 'req-first',
      'x-webhook-id': 'wh-second',
    })
    expect(extractEventId(headers, '{}')).toBe('req-first')
  })

  it('falls back to body hash when no headers present', () => {
    const headers = new Headers()
    const id = extractEventId(headers, '{"order":123}')
    expect(id).toHaveLength(40) // SHA-256 hex truncated to 40 chars
    expect(id).toMatch(/^[a-f0-9]{40}$/)
  })

  it('body hash is deterministic', () => {
    const headers = new Headers()
    const body = '{"same":"payload"}'
    const a = extractEventId(headers, body)
    const b = extractEventId(headers, body)
    expect(a).toBe(b)
  })

  it('body hash differs for different payloads', () => {
    const headers = new Headers()
    const a = extractEventId(headers, '{"a":1}')
    const b = extractEventId(headers, '{"b":2}')
    expect(a).not.toBe(b)
  })
})

// ── claimWebhookEvent ──

describe('webhook-dedup — claimWebhookEvent', () => {
  function makeMockSupabase(insertError: unknown = null) {
    return {
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockResolvedValue({ error: insertError }),
      }),
    }
  }

  it('returns true (new event) when insert succeeds', async () => {
    const supabase = makeMockSupabase(null)
    const result = await claimWebhookEvent(supabase, 'yampi', 'evt-001')
    expect(result).toBe(true)
    expect(supabase.from).toHaveBeenCalledWith('webhook_events')
  })

  it('returns false (duplicate) when insert fails with conflict', async () => {
    const supabase = makeMockSupabase({ code: '23505', message: 'unique violation' })
    const result = await claimWebhookEvent(supabase, 'yampi', 'evt-001')
    expect(result).toBe(false)
  })

  it('passes correct row shape to insert', async () => {
    const mockInsert = vi.fn().mockResolvedValue({ error: null })
    const supabase = {
      from: vi.fn().mockReturnValue({ insert: mockInsert }),
    }
    await claimWebhookEvent(supabase, 'mercadolivre', 'evt-abc')
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'mercadolivre',
        event_id: 'evt-abc',
        processed_at: expect.any(String),
      }),
    )
  })
})

// ── cleanupOldWebhookEvents ──

describe('webhook-dedup — cleanupOldWebhookEvents', () => {
  it('deletes rows older than 7 days', async () => {
    const mockLt = vi.fn().mockResolvedValue({ error: null })
    const mockDelete = vi.fn().mockReturnValue({ lt: mockLt })
    const supabase = {
      from: vi.fn().mockReturnValue({ delete: mockDelete }),
    }

    await cleanupOldWebhookEvents(supabase)

    expect(supabase.from).toHaveBeenCalledWith('webhook_events')
    expect(mockDelete).toHaveBeenCalled()
    expect(mockLt).toHaveBeenCalledWith('processed_at', expect.any(String))

    // Verify the cutoff is approximately 7 days ago
    const cutoffStr = mockLt.mock.calls[0][1] as string
    const cutoff = new Date(cutoffStr)
    const now = new Date()
    const diffDays = (now.getTime() - cutoff.getTime()) / (1000 * 60 * 60 * 24)
    expect(diffDays).toBeGreaterThan(6.9)
    expect(diffDays).toBeLessThan(7.1)
  })
})
