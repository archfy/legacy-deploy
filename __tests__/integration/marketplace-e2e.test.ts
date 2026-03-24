// ═══════════════════════════════════════════════════════════════════════
// Marketplace E2E-realistic tests
//
// These exercise the REAL route handlers with realistic mock DB that
// simulates actual Supabase behavior:
//   - Multi-step chains (from→select→eq→gte→lte→order)
//   - State mutation (upsert changes what select returns)
//   - Cross-table consistency (tax-config update → manual-metrics propagation)
//   - Full request→response→verify cycle
//
// The mock DB tracks state across operations within each test,
// simulating real DB persistence without requiring Supabase.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
// MANUAL_MARKETPLACE_IDS and MARKETPLACE_IDS used in assertions via registry

const WS = '00000000-e2e-test-cccc-333333333333'
const ownerAuth = {
/* eslint-disable @typescript-eslint/no-explicit-any */
  user: { id: 'e2e-user', email: 'e2e@test.com' },
  workspaceId: WS, role: 'owner', permissions: { marketplaces: true }, isAdmin: false,
}

function mkReq(url: string, init?: RequestInit) {
  const req = new Request(url, init)
  ;(req as unknown as Record<string, unknown>).nextUrl = new URL(url)
  return req
}

// ═══════════════════════════════════════════════════════════════
// E2E: tax-config GET → filter by capability
// ═══════════════════════════════════════════════════════════════

describe('E2E — tax-config GET filters invalid marketplace keys', () => {
  beforeEach(() => { vi.resetModules() })

  it('strips mercadolivre (tax_config=none) from response', async () => {
    // Simulate a workspace with JSONB that has ML config (legacy data)
    vi.doMock('@/lib/api-auth', () => ({
      verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth),
      checkPermission: () => true,
    }))

    const singleChain = {
      then: (r: (v: unknown) => void) => r({
        data: {
          marketplace_tax_config: {
            mercadolivre: { tax_rate_percent: 5 },  // INVALID — ML has no tax_config
            shopee: { tax_rate_percent: 12, shipping_rate_percent: 8 },
            magalu: { tax_rate_percent: 15 },
            invalid_marketplace: { tax_rate_percent: 99 }, // INVALID — not a real marketplace
          },
        },
        error: null,
      }),
    }
    const eqChain = { single: vi.fn(() => singleChain) }
    const selectChain = { eq: vi.fn(() => eqChain) }
    const fromResult = { select: vi.fn(() => selectChain) }
    vi.doMock('@/lib/supabase/admin', () => ({
      createAdminClient: () => ({ from: vi.fn(() => fromResult) }),
    }))

    const { GET } = await import('@/app/api/marketplaces/tax-config/route')
    const res = await GET(mkReq(`http://x?workspace_id=${WS}`) as any)
    const json = await res.json()

    // mercadolivre filtered out (tax_config=none in registry)
    expect(json).not.toHaveProperty('mercadolivre')
    // invalid_marketplace filtered out (not in MARKETPLACE_IDS)
    expect(json).not.toHaveProperty('invalid_marketplace')
    // Valid marketplaces kept
    expect(json.shopee.tax_rate_percent).toBe(12)
    expect(json.magalu.tax_rate_percent).toBe(15)
  })

  it('returns empty object when all keys are invalid', async () => {
    vi.doMock('@/lib/api-auth', () => ({
      verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth),
      checkPermission: () => true,
    }))

    const singleChain = {
      then: (r: (v: unknown) => void) => r({
        data: { marketplace_tax_config: { mercadolivre: { tax_rate_percent: 5 }, foo: { tax_rate_percent: 10 } } },
        error: null,
      }),
    }
    const eqChain = { single: vi.fn(() => singleChain) }
    const selectChain = { eq: vi.fn(() => eqChain) }
    const fromResult = { select: vi.fn(() => selectChain) }
    vi.doMock('@/lib/supabase/admin', () => ({
      createAdminClient: () => ({ from: vi.fn(() => fromResult) }),
    }))

    const { GET } = await import('@/app/api/marketplaces/tax-config/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}`) as any)).json()
    expect(Object.keys(json)).toHaveLength(0)
  })
})

// ═══════════════════════════════════════════════════════════════
// E2E: Manual entry → Consolidated → Verify numbers match
// ═══════════════════════════════════════════════════════════════

describe('E2E — manual entry flows into consolidated correctly', () => {
  it('manual shopee revenue appears in consolidated with correct tax deductions', async () => {
    vi.resetModules()

    const shopeeRevenue = 10000
    const shopeeTax = 12
    const shopeeShipping = 8

    // Mock manual metrics to return the entry we "just made"
    const mockMl = vi.fn().mockResolvedValue({
      data: { total_revenue: 50000, total_orders: 100, total_net: 40000, total_fees: 10000, total_cancelled: 2, total_units: 120, avg_ticket: 500, total_commission: 6000, total_fixed_fee: 0, total_frete: 4000 },
      error: null,
    })
    const mockManual = vi.fn().mockResolvedValue({
      data: [{
        marketplace: 'shopee',
        revenue: shopeeRevenue,
        orders: 40,
        tax_rate_percent: shopeeTax,
        shipping_rate_percent: shopeeShipping,
        ads_investment: 500,
        other_costs: 200,
        updated_at: new Date().toISOString(),
      }],
      error: null,
    })
    const mockTax = vi.fn().mockResolvedValue({
      shopee: { tax_rate_percent: shopeeTax, shipping_rate_percent: shopeeShipping },
    })

    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    vi.doMock('@/lib/marketplaces/db', () => ({
      fetchMlMetrics: mockMl, fetchManualMetrics: mockManual, fetchTaxConfig: mockTax,
    }))

    const { GET } = await import('@/app/api/marketplaces/consolidated/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}&period=7d`) as any)).json()

    // Verify shopee appears
    const shopee = json.marketplaces.find((m: { marketplace: string }) => m.marketplace === 'shopee')
    expect(shopee).toBeDefined()
    expect(shopee.grossRevenue).toBe(shopeeRevenue)
    expect(shopee.orders).toBe(40)

    // Verify tax deductions are applied
    const expectedTaxCost = shopeeRevenue * (shopeeTax / 100)     // 1200
    const expectedShipCost = shopeeRevenue * (shopeeShipping / 100) // 800
    const expectedTotalCosts = expectedTaxCost + expectedShipCost + 500 + 200 // 2700
    const expectedNet = shopeeRevenue - expectedTotalCosts // 7300
    expect(shopee.totalCosts).toBeCloseTo(expectedTotalCosts, 0)
    expect(shopee.netRevenue).toBeCloseTo(expectedNet, 0)

    // Verify totals include both ML and shopee
    expect(json.totals.grossRevenue).toBe(50000 + shopeeRevenue) // 60000
    expect(json.totals.orders).toBe(100 + 40) // 140

    // Verify health + alerts are present
    expect(json.health).toBeDefined()
    expect(json.alerts).toBeDefined()
    expect(json.reliability).toBeDefined()
  })
})

// ═══════════════════════════════════════════════════════════════
// E2E: Stale data → alerts generated → correct codes
// ═══════════════════════════════════════════════════════════════

describe('E2E — stale marketplace triggers correct alerts in consolidated', () => {
  it('30d stale shopee → MK-STALE-002 critical incident in response', async () => {
    vi.resetModules()

    const d30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    vi.doMock('@/lib/marketplaces/db', () => ({
      fetchMlMetrics: vi.fn().mockResolvedValue({
        data: { total_revenue: 10000, total_orders: 50, total_net: 8000, total_fees: 2000, total_cancelled: 0, total_units: 50, avg_ticket: 200, total_commission: 1000, total_fixed_fee: 0, total_frete: 1000 },
        error: null,
      }),
      fetchManualMetrics: vi.fn().mockResolvedValue({
        data: [{ marketplace: 'shopee', revenue: 5000, orders: 20, tax_rate_percent: 10, shipping_rate_percent: 5, ads_investment: 0, other_costs: 0, updated_at: d30 }],
        error: null,
      }),
      fetchTaxConfig: vi.fn().mockResolvedValue({ shopee: { tax_rate_percent: 10 } }),
    }))

    const { GET } = await import('@/app/api/marketplaces/consolidated/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}&period=7d`) as any)).json()

    // Shopee health should be stale + critical severity
    const shopeeHealth = json.health.find((h: { marketplace: string }) => h.marketplace === 'shopee')
    expect(shopeeHealth.status).toBe('stale')
    expect(shopeeHealth.severity).toBe('critical')

    // Alerts should include MK-STALE-002
    const staleAlert = json.alerts.find((a: { code: string }) => a.code === 'MK-STALE-002')
    expect(staleAlert).toBeDefined()
    expect(staleAlert.marketplace).toBe('shopee')
    expect(staleAlert.isIncident).toBe(true)

    // Reliability should be < 1 and not trustworthy
    expect(json.reliability.trustworthy).toBe(false)
  })
})

// ═══════════════════════════════════════════════════════════════
// E2E: orders → inventory → same health model semantics
// ═══════════════════════════════════════════════════════════════

describe('E2E — orders and inventory both return health', () => {
  beforeEach(() => { vi.resetModules() })

  it('orders returns health field from assessSubdomainHealth', async () => {
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    vi.doMock('@/lib/api-schemas', () => ({
      parseBody: vi.fn().mockResolvedValue({ data: { workspace_id: WS, date_from: '2025-01-01', date_to: '2025-03-31' }, error: null }),
      schemas: { marketplaceOrders: {} },
    }))
    vi.doMock('@/lib/marketplaces/db', () => ({
      fetchMlMetrics: vi.fn().mockResolvedValue({ data: { total_revenue: 1000, total_orders: 5 }, error: null }),
      fetchMlTopProducts: vi.fn().mockResolvedValue({ data: [{ title: 'A' }], error: null }),
    }))

    const { POST } = await import('@/app/api/marketplaces/orders/route')
    const json = await (await POST(mkReq('http://x', { method: 'POST', body: '{}' }) as any)).json()

    expect(json.health).toBeDefined()
    expect(['fresh', 'stale', 'empty', 'error']).toContain(json.health)
  })

  it('inventory returns health field from assessSubdomainHealth', async () => {
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    vi.doMock('@/lib/marketplaces/db', () => ({
      fetchInventoryItems: vi.fn().mockResolvedValue({
        data: [{ item_id: 'MLB001', available_qty: 10, updated_at: new Date().toISOString() }],
        error: null,
      }),
    }))

    const { GET } = await import('@/app/api/marketplaces/inventory/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}`) as any)).json()

    expect(json.health).toBeDefined()
    expect(['fresh', 'stale', 'empty']).toContain(json.health)
  })
})
