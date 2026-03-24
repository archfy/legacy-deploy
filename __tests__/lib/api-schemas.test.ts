import { describe, it, expect } from 'vitest'
import { schemas } from '@/lib/api-schemas'

describe('schemas.shopifyConnect', () => {
  const schema = schemas.shopifyConnect

  it('accepts valid input', () => {
    const result = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      domain: 'mystore.myshopify.com',
      access_token: 'shpat_123abc',
    })
    expect(result.success).toBe(true)
  })

  it('rejects missing workspace_id', () => {
    const result = schema.safeParse({
      domain: 'mystore.myshopify.com',
      access_token: 'shpat_123abc',
    })
    expect(result.success).toBe(false)
  })

  it('rejects non-UUID workspace_id', () => {
    const result = schema.safeParse({
      workspace_id: 'not-a-uuid',
      domain: 'mystore.myshopify.com',
      access_token: 'shpat_123abc',
    })
    expect(result.success).toBe(false)
  })

  it('rejects empty domain', () => {
    const result = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      domain: '',
      access_token: 'shpat_123abc',
    })
    expect(result.success).toBe(false)
  })

  it('rejects empty access_token', () => {
    const result = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      domain: 'mystore',
      access_token: '',
    })
    expect(result.success).toBe(false)
  })
})

describe('schemas.syncRequest', () => {
  const schema = schemas.syncRequest

  it('accepts workspace_id only', () => {
    const result = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
    })
    expect(result.success).toBe(true)
  })

  it('accepts full date range', () => {
    const result = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      date_from: '2025-01-01',
      date_to: '2025-01-31',
      force: true,
    })
    expect(result.success).toBe(true)
  })

  it('rejects invalid date format', () => {
    const result = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      date_from: '01/01/2025',
    })
    expect(result.success).toBe(false)
  })
})

describe('schemas.disconnectIntegration', () => {
  const schema = schemas.disconnectIntegration

  it('accepts valid input', () => {
    const result = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      provider: 'meta_ads',
    })
    expect(result.success).toBe(true)
  })

  it('rejects empty provider', () => {
    const result = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      provider: '',
    })
    expect(result.success).toBe(false)
  })
})

describe('schemas.influencerMutation', () => {
  const schema = schemas.influencerMutation

  it('accepts minimal create payload', () => {
    const result = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Test Influencer',
      coupon_code: 'TESTCODE',
    })
    expect(result.success).toBe(true)
  })

  it('validates fee_type enum', () => {
    const valid = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      fee_type: 'monthly',
    })
    expect(valid.success).toBe(true)

    const invalid = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      fee_type: 'invalid_type',
    })
    expect(invalid.success).toBe(false)
  })

  it('validates commission_pct range', () => {
    const valid = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      commission_pct: 15,
    })
    expect(valid.success).toBe(true)

    const tooHigh = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      commission_pct: 150,
    })
    expect(tooHigh.success).toBe(false)
  })

  it('allows nullable fields', () => {
    const result = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      instagram: null,
      monthly_fee: null,
      start_date: null,
    })
    expect(result.success).toBe(true)
  })
})

describe('schemas.influencerDelete', () => {
  const schema = schemas.influencerDelete

  it('requires both id and workspace_id as UUIDs', () => {
    const valid = schema.safeParse({
      id: '550e8400-e29b-41d4-a716-446655440000',
      workspace_id: '550e8400-e29b-41d4-a716-446655440001',
    })
    expect(valid.success).toBe(true)

    const invalidId = schema.safeParse({
      id: 'not-uuid',
      workspace_id: '550e8400-e29b-41d4-a716-446655440001',
    })
    expect(invalidId.success).toBe(false)
  })
})

describe('schemas.mlBackfillFees', () => {
  const schema = schemas.mlBackfillFees

  it('validates month format YYYY-MM', () => {
    const valid = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      month: '2025-03',
    })
    expect(valid.success).toBe(true)

    const invalid = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      month: '2025-3',
    })
    expect(invalid.success).toBe(false)
  })

  it('validates limit range', () => {
    const valid = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      month: '2025-03',
      limit: 500,
    })
    expect(valid.success).toBe(true)

    const tooHigh = schema.safeParse({
      workspace_id: '550e8400-e29b-41d4-a716-446655440000',
      month: '2025-03',
      limit: 5000,
    })
    expect(tooHigh.success).toBe(false)
  })
})
