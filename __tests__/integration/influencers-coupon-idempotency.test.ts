// ═══════════════════════════════════════════════════════════════════════
// influencers-coupon-idempotency.test.ts
// Proves: coupon creation through mutation service is idempotent.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { clearIdempotencyCache } from '@/lib/influencers/mutation-state'
import { createCouponMutation } from '@/lib/influencers/mutations'

beforeEach(() => { clearIdempotencyCache(); vi.restoreAllMocks() })

const COUPON_INPUT = { workspaceId: 'ws-coupon-001', couponCode: 'PROMO20', discountType: 'percent', discountValue: 20, maxUses: 100 }

describe('Coupon creation — idempotency under replay', () => {
  it('first creation hits API and succeeds', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ success: true, coupon_id: 'c-123' }), { status: 200 })
    )

    const result = await createCouponMutation(COUPON_INPUT)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.idempotent_replay).toBe(false)
      expect(result.operation_id).toContain('influencers:create_coupon')
    }
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('double submit of same coupon returns replay without duplicate API call', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ success: true }), { status: 200 })
    )

    await createCouponMutation(COUPON_INPUT)
    const second = await createCouponMutation(COUPON_INPUT)

    expect(second.ok).toBe(true)
    if (second.ok) expect(second.idempotent_replay).toBe(true)
    expect(fetchSpy).toHaveBeenCalledTimes(1) // only 1 real call
  })

  it('different coupon code bypasses cache', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ success: true }), { status: 200 })
    )

    await createCouponMutation(COUPON_INPUT)
    await createCouponMutation({ ...COUPON_INPUT, couponCode: 'SUMMER30' })

    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('different discount value bypasses cache', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ success: true }), { status: 200 })
    )

    await createCouponMutation(COUPON_INPUT)
    await createCouponMutation({ ...COUPON_INPUT, discountValue: 30 })

    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('API error returns proper failure envelope', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'Yampi API error' }), { status: 500 })
    )

    const result = await createCouponMutation(COUPON_INPUT)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.retryable).toBe(true)
      expect(result.code).toBe('INF_COUPON_FAILED')
    }
  })

  it('network failure returns retryable envelope', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('timeout'))

    const result = await createCouponMutation(COUPON_INPUT)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.retryable).toBe(true)
      expect(result.code).toBe('INF_COUPON_NETWORK')
    }
  })
})
