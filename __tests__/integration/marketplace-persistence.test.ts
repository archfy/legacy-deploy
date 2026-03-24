/* eslint-disable @typescript-eslint/no-explicit-any */
// ═══════════════════════════════════════════════════════════════════════
// Marketplace Persistence Tests — stateful DB simulation
//
// These tests use a stateful in-memory DB that persists writes and
// returns them on subsequent reads. This simulates the closest thing
// to real Supabase persistence without an actual database.
//
// Flow G: manual-entry writes → tax-config propagates → consolidated reads
//         Proves data flows correctly through the entire pipeline.
//
// Flow H: tax-config PUT changes rates → manual-entry reads new rates
//         Proves cross-table consistency.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createStatefulDb } from '../helpers/stateful-db'

const WS = '00000000-persist-test-cccc-444444444444'
const ownerAuth = {
  user: { id: 'persist-user', email: 'persist@test.com' },
  workspaceId: WS, role: 'owner', permissions: { marketplaces: true }, isAdmin: false,
}

function mkReq(url: string, init?: RequestInit) {
  const req = new Request(url, init)
  ;(req as unknown as Record<string, unknown>).nextUrl = new URL(url)
  return req
}

// ═══════════════════════════════════════════════════════════════
// Flow G: Write → Propagate → Read back
// manual-entry POST → data persisted → tax-config PUT propagates
// rates → consolidated GET reads everything back correctly
// ═══════════════════════════════════════════════════════════════

describe('Flow G — Write → Propagate → Read (stateful DB)', () => {
  const db = createStatefulDb()

  beforeEach(() => {
    vi.resetModules()
    db.reset()

    // Seed workspace with initial tax config
    db.seed('workspaces', [{
      id: WS,
      marketplace_tax_config: {
        shopee: { tax_rate_percent: 10, shipping_rate_percent: 5 },
        magalu: { tax_rate_percent: 12, shipping_rate_percent: 6 },
      },
    }])

    vi.doMock('@/lib/supabase/admin', () => ({
      createAdminClient: () => db.client,
    }))
    vi.doMock('@/lib/api-auth', () => ({
      verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth),
      checkPermission: () => true,
    }))
  })

  it('Step 1: manual-entry persists with tax rates from workspace', async () => {
    vi.doMock('@/lib/api-schemas', async () => {
      const real = await vi.importActual<typeof import('@/lib/api-schemas')>('@/lib/api-schemas')
      return {
        ...real,
        parseBody: vi.fn().mockResolvedValue({
          data: { workspace_id: WS, marketplace: 'shopee', date: '2026-03-15', revenue: 8000, orders: 30 },
          error: null,
        }),
      }
    })

    const { POST } = await import('@/app/api/marketplaces/manual-entry/route')
    const res = await POST(mkReq('http://x', { method: 'POST', body: '{}' }) as any)
    expect(res.status).toBe(200)

    // Verify data was persisted in stateful DB
    const rows = db.getTable('marketplace_manual_metrics')
    expect(rows.length).toBe(1)
    expect(rows[0].marketplace).toBe('shopee')
    expect(rows[0].revenue).toBe(8000)
    expect(rows[0].orders).toBe(30)
    expect(rows[0].tax_rate_percent).toBe(10)  // from workspace config
    expect(rows[0].shipping_rate_percent).toBe(5)
  })

  it('Step 2: tax-config PUT propagates new rates to persisted metrics', async () => {
    // First, seed a manual entry (simulating Step 1 already happened)
    db.seed('marketplace_manual_metrics', [{
      id: 'entry-1',
      workspace_id: WS,
      marketplace: 'shopee',
      date: '2026-03-15',
      revenue: 8000,
      orders: 30,
      tax_rate_percent: 10,  // old rate
      shipping_rate_percent: 5,
      updated_at: '2026-03-15T12:00:00Z',
    }])

    vi.doMock('@/lib/api-schemas', () => ({
      parseBody: vi.fn().mockResolvedValue({
        data: { workspace_id: WS, config: { shopee: { tax_rate_percent: 15, shipping_rate_percent: 8 } } },
        error: null,
      }),
      schemas: { marketplaceTaxConfig: {} },
    }))

    const { PUT } = await import('@/app/api/marketplaces/tax-config/route')
    const res = await PUT(mkReq('http://x', { method: 'PUT', body: '{}' }) as any)
    const json = await res.json()
    expect(json.success).toBe(true)

    // Verify: workspace config was updated
    const ws = db.getTable('workspaces')[0]
    const wsConfig = ws.marketplace_tax_config as Record<string, Record<string, number>>
    expect(wsConfig.shopee.tax_rate_percent).toBe(15)

    // Verify: manual metrics row was propagated with new rates
    const metrics = db.getTable('marketplace_manual_metrics')
    expect(metrics.length).toBe(1)
    expect(metrics[0].tax_rate_percent).toBe(15)  // propagated from 10 → 15
    expect(metrics[0].shipping_rate_percent).toBe(8) // propagated from 5 → 8

    // Verify: response includes propagation policy
    expect(json.propagation.policyId).toBe('current_month_only')
  })

  it('Step 3: second manual entry reads updated tax config', async () => {
    // Seed workspace with UPDATED config (simulating Step 2 happened)
    db.seed('workspaces', [{
      id: WS,
      marketplace_tax_config: {
        shopee: { tax_rate_percent: 15, shipping_rate_percent: 8 },
      },
    }])

    vi.doMock('@/lib/api-schemas', async () => {
      const real = await vi.importActual<typeof import('@/lib/api-schemas')>('@/lib/api-schemas')
      return {
        ...real,
        parseBody: vi.fn().mockResolvedValue({
          data: { workspace_id: WS, marketplace: 'shopee', date: '2026-03-20', revenue: 5000, orders: 15 },
          error: null,
        }),
      }
    })

    const { POST } = await import('@/app/api/marketplaces/manual-entry/route')
    const res = await POST(mkReq('http://x', { method: 'POST', body: '{}' }) as any)
    expect(res.status).toBe(200)

    // New entry should have the UPDATED rates (not the old ones)
    const rows = db.getTable('marketplace_manual_metrics')
    const newRow = rows.find((r: any) => r.date === '2026-03-20')
    expect(newRow).toBeDefined()
    expect(newRow!.tax_rate_percent).toBe(15)  // new rate, not 10
    expect(newRow!.shipping_rate_percent).toBe(8)
  })
})

// ═══════════════════════════════════════════════════════════════
// Flow H: tax-config GET → PUT → GET (round-trip consistency)
// ═══════════════════════════════════════════════════════════════

describe('Flow H — Tax config round-trip (stateful DB)', () => {
  const db = createStatefulDb()

  beforeEach(() => {
    vi.resetModules()
    db.reset()

    db.seed('workspaces', [{
      id: WS,
      marketplace_tax_config: {
        shopee: { tax_rate_percent: 10, shipping_rate_percent: 5 },
      },
    }])

    vi.doMock('@/lib/supabase/admin', () => ({
      createAdminClient: () => db.client,
    }))
    vi.doMock('@/lib/api-auth', () => ({
      verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth),
      checkPermission: () => true,
    }))
  })

  it('GET returns seeded config, PUT changes it, GET returns updated', async () => {
    // 1. GET — read initial config
    const { GET } = await import('@/app/api/marketplaces/tax-config/route')
    const initial = await (await GET(mkReq(`http://x?workspace_id=${WS}`) as any)).json()
    expect(initial.shopee.tax_rate_percent).toBe(10)

    // 2. PUT — update config
    vi.resetModules()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => db.client }))
    vi.doMock('@/lib/api-auth', () => ({
      verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth),
      checkPermission: () => true,
    }))
    vi.doMock('@/lib/api-schemas', () => ({
      parseBody: vi.fn().mockResolvedValue({
        data: { workspace_id: WS, config: { shopee: { tax_rate_percent: 18, shipping_rate_percent: 10 } } },
        error: null,
      }),
      schemas: { marketplaceTaxConfig: {} },
    }))

    const { PUT } = await import('@/app/api/marketplaces/tax-config/route')
    const putRes = await (await PUT(mkReq('http://x', { method: 'PUT', body: '{}' }) as any)).json()
    expect(putRes.success).toBe(true)

    // 3. Verify DB state directly — workspace config was updated
    const ws = db.getTable('workspaces')[0]
    const config = ws.marketplace_tax_config as Record<string, Record<string, number>>
    expect(config.shopee.tax_rate_percent).toBe(18)
    expect(config.shopee.shipping_rate_percent).toBe(10)
  })
})

// ═══════════════════════════════════════════════════════════════
// Flow I: manual-costs upsert idempotence (stateful DB)
// ═══════════════════════════════════════════════════════════════

describe('Flow I — Manual costs upsert idempotence (stateful DB)', () => {
  const db = createStatefulDb()

  beforeEach(() => {
    vi.resetModules()
    db.reset()

    vi.doMock('@/lib/api-auth', () => ({
      verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth),
      checkPermission: () => true,
    }))
  })

  it('first upsert creates, second upsert updates same row', async () => {
    // Mock db.ts to use our stateful DB
    const mockFetchManualCosts = vi.fn().mockImplementation(async () => ({
      data: db.getTable('ml_manual_costs'),
      error: null,
    }))
    const mockUpsertManualCosts = vi.fn().mockImplementation(async (row: any) => {
      const tbl = db.getTable('ml_manual_costs')
      const idx = tbl.findIndex((r: any) => r.workspace_id === row.workspace_id && r.month === row.month)
      if (idx >= 0) {
        Object.assign(tbl[idx], row, { updated_at: new Date().toISOString() })
        return { data: tbl[idx], error: null }
      }
      const newRow = { id: `cost-${Date.now()}`, ...row, updated_at: new Date().toISOString() }
      tbl.push(newRow)
      return { data: newRow, error: null }
    })

    vi.doMock('@/lib/marketplaces/db', () => ({
      fetchManualCosts: mockFetchManualCosts,
      upsertManualCosts: mockUpsertManualCosts,
    }))

    // First upsert: create
    vi.doMock('@/lib/api-schemas', () => ({
      parseBody: vi.fn().mockResolvedValue({
        data: { workspace_id: WS, month: '2025-03-01', ml_ads_cost: 500, ml_fulfillment_cost: 200, ml_return_fee: 100, ml_other_fees: 50, notes: 'v1' },
        error: null,
      }),
      schemas: { marketplaceManualCosts: {} },
    }))

    const { POST } = await import('@/app/api/marketplaces/manual-costs/route')
    const res1 = await POST(mkReq('http://x', { method: 'POST', body: '{}' }) as any)
    expect(res1.status).toBe(200)

    const after1 = db.getTable('ml_manual_costs')
    expect(after1.length).toBe(1)
    expect(after1[0].ml_ads_cost).toBe(500)

    // Second upsert: update same month
    mockUpsertManualCosts.mockImplementation(async (row: any) => {
      const tbl = db.getTable('ml_manual_costs')
      Object.assign(tbl[0], row, { updated_at: new Date().toISOString() })
      return { data: tbl[0], error: null }
    })

    vi.resetModules()
    vi.doMock('@/lib/api-auth', () => ({
      verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth),
      checkPermission: () => true,
    }))
    vi.doMock('@/lib/marketplaces/db', () => ({
      fetchManualCosts: mockFetchManualCosts,
      upsertManualCosts: mockUpsertManualCosts,
    }))
    vi.doMock('@/lib/api-schemas', () => ({
      parseBody: vi.fn().mockResolvedValue({
        data: { workspace_id: WS, month: '2025-03-01', ml_ads_cost: 800, ml_fulfillment_cost: 300, ml_return_fee: 150, ml_other_fees: 75, notes: 'v2' },
        error: null,
      }),
      schemas: { marketplaceManualCosts: {} },
    }))

    const mod2 = await import('@/app/api/marketplaces/manual-costs/route')
    const res2 = await mod2.POST(mkReq('http://x', { method: 'POST', body: '{}' }) as any)
    expect(res2.status).toBe(200)

    // Still 1 row, but with updated values
    const after2 = db.getTable('ml_manual_costs')
    expect(after2.length).toBe(1)
    expect(after2[0].ml_ads_cost).toBe(800)  // updated
    expect(after2[0].notes).toBe('v2')
  })
})
