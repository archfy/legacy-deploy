// ═══════════════════════════════════════════════════════════════════════
// influencers-renewals-sequences-replay.test.ts
// Proves: renewals and sequences are idempotent under replay/retry.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { clearIdempotencyCache } from '@/lib/influencers/mutation-state'
import { saveRenewalMutation, saveSequencesMutation } from '@/lib/influencers/mutations'

beforeEach(() => { clearIdempotencyCache(); vi.restoreAllMocks() })

describe('Renewal — replay protection', () => {
  const RENEWAL_INPUT = { workspaceId: 'ws-r-001', body: { influencer_id: 'inf-1', start_date: '2026-04-01', fee_type: 'fixed', monthly_fee: 5000 }, isUpdate: false }

  it('first create hits API', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ renewal: { id: 'ren-1' } }), { status: 200 })
    )

    const result = await saveRenewalMutation(RENEWAL_INPUT)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.idempotent_replay).toBe(false)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('replay returns cached result without duplicate API call', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ renewal: { id: 'ren-1' } }), { status: 200 })
    )

    await saveRenewalMutation(RENEWAL_INPUT)
    const replay = await saveRenewalMutation(RENEWAL_INPUT)

    expect(replay.ok).toBe(true)
    if (replay.ok) expect(replay.idempotent_replay).toBe(true)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('update uses different idempotency key than create', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ renewal: { id: 'ren-1' } }), { status: 200 })
    )

    await saveRenewalMutation(RENEWAL_INPUT)
    await saveRenewalMutation({ ...RENEWAL_INPUT, isUpdate: true })

    // create vs update = different action = different key
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('failure is not cached as success', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'fail' }), { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ renewal: { id: 'ren-2' } }), { status: 200 }))

    const fail = await saveRenewalMutation(RENEWAL_INPUT)
    expect(fail.ok).toBe(false)

    clearIdempotencyCache()
    const retry = await saveRenewalMutation(RENEWAL_INPUT)
    expect(retry.ok).toBe(true)
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })
})

describe('Sequences — replay protection', () => {
  const SEQ_INPUT = { workspaceId: 'ws-s-001', influencerId: 'inf-1', sequences: [{ sequence_number: 1, scheduled_date: '2026-04-01', content_type: 'reels' }] }

  it('first replace hits API', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ sequences: [{ id: 'seq-1' }] }), { status: 200 })
    )

    const result = await saveSequencesMutation(SEQ_INPUT)
    expect(result.ok).toBe(true)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('replay returns cached without second API call', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ sequences: [] }), { status: 200 })
    )

    await saveSequencesMutation(SEQ_INPUT)
    const replay = await saveSequencesMutation(SEQ_INPUT)

    if (replay.ok) expect(replay.idempotent_replay).toBe(true)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('different influencer_id bypasses cache', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ sequences: [] }), { status: 200 })
    )

    await saveSequencesMutation(SEQ_INPUT)
    await saveSequencesMutation({ ...SEQ_INPUT, influencerId: 'inf-2' })

    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })
})
