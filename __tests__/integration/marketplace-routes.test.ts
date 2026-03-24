// ═══════════════════════════════════════════════════════════════════════
// Marketplace Route Tests — runtime proof for Block 2
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createMockSupabase } from '../helpers/mock-supabase'
import { MANUAL_MARKETPLACE_IDS } from '@/lib/marketplaces/marketplace-registry'

const WS = '00000000-aaaa-bbbb-cccc-222222222222'

const ownerAuth = {
  user: { id: 'user-1', email: 'test@test.com' },
  workspaceId: WS,
  role: 'owner',
  permissions: { marketplaces: true },
  isAdmin: false,
}

const menteeAuth = {
/* eslint-disable @typescript-eslint/no-explicit-any */
  user: { id: 'user-2', email: 'mentee@test.com' },
  workspaceId: WS,
  role: 'mentee',
  permissions: {},
  isAdmin: false,
}

function mkReq(url: string, init?: RequestInit) {
  const req = new Request(url, init)
  const parsedUrl = new URL(url)
  ;(req as unknown as Record<string, unknown>).nextUrl = parsedUrl
  return req
}

// ═══ §1 consolidated ═══

describe('consolidated/route.ts', () => {
  const mockMl = vi.fn()
  const mockManual = vi.fn()
  const mockTax = vi.fn()

  beforeEach(() => {
    vi.resetModules()
    mockMl.mockReset(); mockManual.mockReset(); mockTax.mockReset()
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    vi.doMock('@/lib/marketplaces/db', () => ({ fetchMlMetrics: mockMl, fetchManualMetrics: mockManual, fetchTaxConfig: mockTax }))
  })

  const mlFull = { total_revenue: 10000, total_orders: 50, total_net: 8000, total_fees: 2000, total_cancelled: 2, total_units: 60, avg_ticket: 200, total_commission: 1200, total_fixed_fee: 0, total_frete: 800 }

  it('aggregates ML auto + manual marketplaces', async () => {
    mockMl.mockResolvedValue({ data: mlFull, error: null })
    mockManual.mockResolvedValue({ data: [{ marketplace: 'shopee', revenue: 5000, orders: 20, tax_rate_percent: 10, shipping_rate_percent: 5, ads_investment: 100, other_costs: 50, updated_at: new Date().toISOString() }], error: null })
    mockTax.mockResolvedValue({})

    const { GET } = await import('@/app/api/marketplaces/consolidated/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}&period=7d`) as any)).json()

    expect(json.marketplaces).toHaveLength(MANUAL_MARKETPLACE_IDS.length + 1)
    expect(json.marketplaces[0].marketplace).toBe('mercadolivre')
    expect(json.marketplaces[0].grossRevenue).toBe(10000)
    expect(json.marketplaces[0].auto).toBe(true)
    const shopee = json.marketplaces.find((m: { marketplace: string }) => m.marketplace === 'shopee')
    expect(shopee.grossRevenue).toBe(5000)
    expect(json.totals.grossRevenue).toBe(15000)
  })

  it('returns health array', async () => {
    mockMl.mockResolvedValue({ data: { ...mlFull, total_revenue: 1 }, error: null })
    mockManual.mockResolvedValue({ data: [], error: null })
    mockTax.mockResolvedValue({})
    const { GET } = await import('@/app/api/marketplaces/consolidated/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}`) as any)).json()
    expect(Array.isArray(json.health)).toBe(true)
    expect(json.health.find((h: { marketplace: string }) => h.marketplace === 'mercadolivre')).toBeDefined()
  })

  it('400 without workspace_id', async () => {
    const { GET } = await import('@/app/api/marketplaces/consolidated/route')
    expect((await GET(mkReq('http://x') as any)).status).toBe(400)
  })

  it('500 on DB error', async () => {
    mockMl.mockResolvedValue({ data: null, error: null })
    mockManual.mockResolvedValue({ data: [], error: { message: 'boom' } })
    mockTax.mockResolvedValue({})
    const { GET } = await import('@/app/api/marketplaces/consolidated/route')
    expect((await GET(mkReq(`http://x?workspace_id=${WS}`) as any)).status).toBe(500)
  })

  it('zeroed rows for manual marketplaces with no data', async () => {
    mockMl.mockResolvedValue({ data: { ...mlFull, total_revenue: 0, total_orders: 0, total_net: 0 }, error: null })
    mockManual.mockResolvedValue({ data: [], error: null })
    mockTax.mockResolvedValue({})
    const { GET } = await import('@/app/api/marketplaces/consolidated/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}`) as any)).json()
    for (const mk of MANUAL_MARKETPLACE_IDS) {
      const row = json.marketplaces.find((m: { marketplace: string }) => m.marketplace === mk)
      expect(row.grossRevenue).toBe(0)
      expect(row.auto).toBe(false)
    }
  })

  it('contribution margin = net/gross * 100', async () => {
    mockMl.mockResolvedValue({ data: { ...mlFull, total_revenue: 10000, total_net: 7000 }, error: null })
    mockManual.mockResolvedValue({ data: [], error: null })
    mockTax.mockResolvedValue({})
    const { GET } = await import('@/app/api/marketplaces/consolidated/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}`) as any)).json()
    expect(json.marketplaces[0].contributionMargin).toBeCloseTo(70, 0)
  })
})

// ═══ §2 orders ═══

describe('orders/route.ts', () => {
  const mockMl = vi.fn()
  const mockTop = vi.fn()

  beforeEach(() => {
    vi.resetModules()
    mockMl.mockReset(); mockTop.mockReset()
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    vi.doMock('@/lib/marketplaces/db', () => ({ fetchMlMetrics: mockMl, fetchMlTopProducts: mockTop }))
    vi.doMock('@/lib/api-schemas', () => ({ parseBody: vi.fn().mockResolvedValue({ data: { workspace_id: WS, date_from: '2025-01-01', date_to: '2025-01-31' }, error: null }), schemas: { marketplaceOrders: {} } }))
  })

  it('returns metrics + top_products', async () => {
    mockMl.mockResolvedValue({ data: { total_revenue: 5000 }, error: null })
    mockTop.mockResolvedValue({ data: [{ title: 'A' }], error: null })
    const { POST } = await import('@/app/api/marketplaces/orders/route')
    const json = await (await POST(mkReq('http://x', { method: 'POST', body: '{}' }) as any)).json()
    expect(json.metrics.total_revenue).toBe(5000)
    expect(json.top_products[0].title).toBe('A')
  })

  it('500 on metrics error', async () => {
    mockMl.mockResolvedValue({ data: null, error: { message: 'fail' } })
    mockTop.mockResolvedValue({ data: [], error: null })
    const { POST } = await import('@/app/api/marketplaces/orders/route')
    expect((await POST(mkReq('http://x', { method: 'POST', body: '{}' }) as any)).status).toBe(500)
  })

  it('500 on top_products error', async () => {
    mockMl.mockResolvedValue({ data: {}, error: null })
    mockTop.mockResolvedValue({ data: null, error: { message: 'fail' } })
    const { POST } = await import('@/app/api/marketplaces/orders/route')
    expect((await POST(mkReq('http://x', { method: 'POST', body: '{}' }) as any)).status).toBe(500)
  })
})

// ═══ §3 manual-entry ═══

describe('manual-entry/route.ts', () => {
  const mockDb = createMockSupabase()

  beforeEach(() => {
    vi.resetModules()
    mockDb.reset()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockDb.client }))
  })

  it('upserts shopee entry with tax config', async () => {
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    vi.doMock('@/lib/api-schemas', async () => {
      const real = await vi.importActual<typeof import('@/lib/api-schemas')>('@/lib/api-schemas')
      return { ...real, parseBody: vi.fn().mockResolvedValue({ data: { workspace_id: WS, marketplace: 'shopee', date: '2025-03-15', revenue: 1000, orders: 10 }, error: null }) }
    })
    mockDb.setSelectResult('workspaces', [{ marketplace_tax_config: { shopee: { tax_rate_percent: 12, shipping_rate_percent: 8 } } }])
    mockDb.setSelectResult('marketplace_manual_metrics', [{ id: 'row-1' }])

    const { POST } = await import('@/app/api/marketplaces/manual-entry/route')
    const res = await POST(mkReq('http://x', { method: 'POST', body: '{}' }) as any)
    expect(res.status).toBe(200)
    const op = mockDb.getOps('marketplace_manual_metrics', 'upsert')[0]
    expect((op.data as Record<string, unknown>).marketplace).toBe('shopee')
    expect((op.data as Record<string, unknown>).tax_rate_percent).toBe(12)
  })

  it('403 for mentee', async () => {
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(menteeAuth), checkPermission: () => false }))
    vi.doMock('@/lib/api-schemas', async () => {
      const real = await vi.importActual<typeof import('@/lib/api-schemas')>('@/lib/api-schemas')
      return { ...real, parseBody: vi.fn().mockResolvedValue({ data: { workspace_id: WS, marketplace: 'shopee', date: '2025-03-15', revenue: 500, orders: 5 }, error: null }) }
    })
    const { POST } = await import('@/app/api/marketplaces/manual-entry/route')
    expect((await POST(mkReq('http://x', { method: 'POST', body: '{}' }) as any)).status).toBe(403)
  })

  it('MANUAL_MARKETPLACE_IDS = 4, excludes mercadolivre', () => {
    expect(MANUAL_MARKETPLACE_IDS).toHaveLength(4)
    expect(MANUAL_MARKETPLACE_IDS).not.toContain('mercadolivre')
  })
})

// ═══ §4 manual-costs ═══

describe('manual-costs/route.ts', () => {
  const mockFetchManualCosts = vi.fn()
  const mockUpsertManualCosts = vi.fn()

  beforeEach(() => {
    vi.resetModules()
    mockFetchManualCosts.mockReset()
    mockUpsertManualCosts.mockReset()

    vi.doMock('@/lib/marketplaces/db', () => ({
      fetchManualCosts: mockFetchManualCosts,
      upsertManualCosts: mockUpsertManualCosts,
    }))
  })

  it('GET aggregates costs', async () => {
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    mockFetchManualCosts.mockResolvedValue({
      data: [
        { ml_ads_cost: 100, ml_fulfillment_cost: 200, ml_return_fee: 50, ml_other_fees: 25 },
        { ml_ads_cost: 150, ml_fulfillment_cost: 100, ml_return_fee: 30, ml_other_fees: 10 },
      ],
      error: null,
    })

    const { GET } = await import('@/app/api/marketplaces/manual-costs/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}&date_from=2025-01-01&date_to=2025-03-31`) as any)).json()
    expect(json.ml_ads_cost).toBe(250)
    expect(json.ml_fulfillment_cost).toBe(300)
    expect(json.ml_return_fee).toBe(80)
    expect(json.ml_other_fees).toBe(35)
    expect(json.months).toHaveLength(2)
  })

  it('GET 400 without dates', async () => {
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    const { GET } = await import('@/app/api/marketplaces/manual-costs/route')
    expect((await GET(mkReq(`http://x?workspace_id=${WS}`) as any)).status).toBe(400)
  })

  it('POST upserts with correct data', async () => {
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    vi.doMock('@/lib/api-schemas', () => ({ parseBody: vi.fn().mockResolvedValue({ data: { workspace_id: WS, month: '2025-03-01', ml_ads_cost: 500, ml_fulfillment_cost: 200, ml_return_fee: 100, ml_other_fees: 50, notes: 'Test' }, error: null }), schemas: { marketplaceManualCosts: {} } }))
    mockUpsertManualCosts.mockResolvedValue({ data: { id: 'c1', ml_ads_cost: 500 }, error: null })

    const { POST } = await import('@/app/api/marketplaces/manual-costs/route')
    const res = await POST(mkReq('http://x', { method: 'POST', body: '{}' }) as any)
    expect(res.status).toBe(200)
    expect(mockUpsertManualCosts).toHaveBeenCalledWith(expect.objectContaining({ ml_ads_cost: 500, workspace_id: WS }))
  })

  it('POST 403 for mentee', async () => {
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(menteeAuth), checkPermission: () => false }))
    vi.doMock('@/lib/api-schemas', () => ({ parseBody: vi.fn().mockResolvedValue({ data: { workspace_id: WS, month: '2025-03-01', ml_ads_cost: 0, ml_fulfillment_cost: 0, ml_return_fee: 0, ml_other_fees: 0 }, error: null }), schemas: { marketplaceManualCosts: {} } }))
    const { POST } = await import('@/app/api/marketplaces/manual-costs/route')
    expect((await POST(mkReq('http://x', { method: 'POST', body: '{}' }) as any)).status).toBe(403)
  })
})

// ═══ §5 tax-config ═══

describe('tax-config/route.ts', () => {
  const mockDb = createMockSupabase()

  beforeEach(() => {
    vi.resetModules()
    mockDb.reset()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockDb.client }))
  })

  it('GET returns config', async () => {
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    mockDb.setSelectResult('workspaces', [{ marketplace_tax_config: { shopee: { tax_rate_percent: 12 } } }])
    const { GET } = await import('@/app/api/marketplaces/tax-config/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}`) as any)).json()
    expect(json.shopee.tax_rate_percent).toBe(12)
  })

  it('GET returns {} when no config', async () => {
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    mockDb.setSelectResult('workspaces', [{ marketplace_tax_config: null }])
    const { GET } = await import('@/app/api/marketplaces/tax-config/route')
    expect(await (await GET(mkReq(`http://x?workspace_id=${WS}`) as any)).json()).toEqual({})
  })

  it('PUT updates and propagates', async () => {
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    vi.doMock('@/lib/api-schemas', () => ({ parseBody: vi.fn().mockResolvedValue({ data: { workspace_id: WS, config: { shopee: { tax_rate_percent: 15, shipping_rate_percent: 10 } } }, error: null }), schemas: { marketplaceTaxConfig: {} } }))
    const { PUT } = await import('@/app/api/marketplaces/tax-config/route')
    const json = await (await PUT(mkReq('http://x', { method: 'PUT', body: '{}' }) as any)).json()
    expect(json.success).toBe(true)
    expect(mockDb.getOps('workspaces', 'update').length).toBeGreaterThan(0)
    const prop = mockDb.getOps('marketplace_manual_metrics', 'update')[0]
    expect((prop.data as Record<string, unknown>).tax_rate_percent).toBe(15)
  })

  it('PUT 403 for mentee', async () => {
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(menteeAuth), checkPermission: () => false }))
    vi.doMock('@/lib/api-schemas', () => ({ parseBody: vi.fn().mockResolvedValue({ data: { workspace_id: WS, config: {} }, error: null }), schemas: { marketplaceTaxConfig: {} } }))
    const { PUT } = await import('@/app/api/marketplaces/tax-config/route')
    expect((await PUT(mkReq('http://x', { method: 'PUT', body: '{}' }) as any)).status).toBe(403)
  })
})

// ═══ §6 inventory ═══

describe('inventory/route.ts', () => {
  const mockFetchInventoryItems = vi.fn()

  beforeEach(() => {
    vi.resetModules()
    mockFetchInventoryItems.mockReset()
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    vi.doMock('@/lib/marketplaces/db', () => ({ fetchInventoryItems: mockFetchInventoryItems }))
  })

  it('returns items with health', async () => {
    mockFetchInventoryItems.mockResolvedValue({
      data: [
        { item_id: 'MLB001', sku: 'A', title: 'Widget', available_qty: 10, sold_qty: 5, price: 49.90, updated_at: new Date().toISOString() },
        { item_id: 'MLB002', sku: 'B', title: 'Gadget', available_qty: 0, sold_qty: 20, price: 99.90, updated_at: new Date().toISOString() },
      ],
      error: null,
    })
    const { GET } = await import('@/app/api/marketplaces/inventory/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}`) as any)).json()
    expect(json.items).toHaveLength(2)
    expect(json.health).toBeDefined()
  })

  it('400 without workspace_id', async () => {
    const { GET } = await import('@/app/api/marketplaces/inventory/route')
    expect((await GET(mkReq('http://x/inventory') as any)).status).toBe(400)
  })

  it('empty array when no items, health = empty', async () => {
    mockFetchInventoryItems.mockResolvedValue({ data: [], error: null })
    const { GET } = await import('@/app/api/marketplaces/inventory/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}`) as any)).json()
    expect(json.items).toEqual([])
    expect(json.health).toBe('empty')
  })
})
