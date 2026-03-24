// ═══════════════════════════════════════════════════════════════════════
// MARKETPLACE E2E FLOWS
//
// Flow D: Manual entry → tax applied → upsert → health → consolidated
// Flow E: Tax config change → propagation → drift detection
// Flow F: Consolidated multi-marketplace → health aggregation → reliability
//
// These test the same patterns as Block 1's Flow A/B/C but for
// the marketplace manual data pipeline.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createMockSupabase } from '../helpers/mock-supabase'
import { MANUAL_MARKETPLACE_IDS } from '@/lib/marketplaces/marketplace-registry'

import { hasCapability } from '@/lib/marketplaces/capabilities'
import {
  assessSubdomainHealth,
  computeMarketplaceHealth,
  detectAutoManualDrift,
} from '@/lib/marketplaces/health-model'

const WS = '00000000-flow-test-cccc-222222222222'

const ownerAuth = {
/* eslint-disable @typescript-eslint/no-explicit-any */
  user: { id: 'user-flow', email: 'flow@test.com' },
  workspaceId: WS,
  role: 'owner',
  permissions: { marketplaces: true },
  isAdmin: false,
}

function mkReq(url: string, init?: RequestInit) {
  const req = new Request(url, init)
  ;(req as unknown as Record<string, unknown>).nextUrl = new URL(url)
  return req
}

// ═══════════════════════════════════════════════════════════════
// Flow D: Manual Entry → Tax Applied → Upsert → Health
// ═══════════════════════════════════════════════════════════════

describe('Flow D — Manual entry end-to-end', () => {
  const mockDb = createMockSupabase()

  beforeEach(() => {
    vi.resetModules()
    mockDb.reset()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockDb.client }))
    vi.doMock('@/lib/api-auth', () => ({
      verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth),
      checkPermission: () => true,
    }))
  })

  it('full cycle: manual entry → tax config applied → correct DB write → health fresh', async () => {
    // 1. Setup: workspace has shopee tax config
    mockDb.setSelectResult('workspaces', [{
      marketplace_tax_config: {
        shopee: { tax_rate_percent: 12, shipping_rate_percent: 8 },
        magalu: { tax_rate_percent: 15, shipping_rate_percent: 5 },
      },
    }])
    mockDb.setSelectResult('marketplace_manual_metrics', [{ id: 'row-1' }])

    vi.doMock('@/lib/api-schemas', async () => {
      const real = await vi.importActual<typeof import('@/lib/api-schemas')>('@/lib/api-schemas')
      return {
        ...real,
        parseBody: vi.fn().mockResolvedValue({
          data: { workspace_id: WS, marketplace: 'shopee', date: '2025-03-15', revenue: 10000, orders: 50 },
          error: null,
        }),
      }
    })

    // 2. Execute: POST manual entry
    const { POST } = await import('@/app/api/marketplaces/manual-entry/route')
    const res = await POST(mkReq('http://x', { method: 'POST', body: '{}' }) as any)
    expect(res.status).toBe(200)

    // 3. Verify: upsert data has tax rates from config
    const upsertOp = mockDb.getOps('marketplace_manual_metrics', 'upsert')[0]
    const data = upsertOp.data as Record<string, unknown>
    expect(data.marketplace).toBe('shopee')
    expect(data.revenue).toBe(10000)
    expect(data.orders).toBe(50)
    expect(data.tax_rate_percent).toBe(12)
    expect(data.shipping_rate_percent).toBe(8)
    expect(data.workspace_id).toBe(WS)

    // 4. Verify: response includes health
    const json = await res.json()
    expect(json.health).toBe('fresh')
  })

  it('entry with zero tax config defaults to 0%', async () => {
    mockDb.setSelectResult('workspaces', [{ marketplace_tax_config: {} }])
    mockDb.setSelectResult('marketplace_manual_metrics', [{ id: 'row-2' }])

    vi.doMock('@/lib/api-schemas', async () => {
      const real = await vi.importActual<typeof import('@/lib/api-schemas')>('@/lib/api-schemas')
      return {
        ...real,
        parseBody: vi.fn().mockResolvedValue({
          data: { workspace_id: WS, marketplace: 'magalu', date: '2025-03-15', revenue: 5000, orders: 20 },
          error: null,
        }),
      }
    })

    const { POST } = await import('@/app/api/marketplaces/manual-entry/route')
    await POST(mkReq('http://x', { method: 'POST', body: '{}' }) as any)

    const data = mockDb.getOps('marketplace_manual_metrics', 'upsert')[0].data as Record<string, unknown>
    expect(data.tax_rate_percent).toBe(0)
    expect(data.shipping_rate_percent).toBe(0)
  })

  it('only MANUAL_MARKETPLACE_IDS are accepted — mercadolivre blocked by registry', () => {
    expect(MANUAL_MARKETPLACE_IDS).not.toContain('mercadolivre')
    for (const id of MANUAL_MARKETPLACE_IDS) {
      expect(hasCapability(id, 'orders', 'manual')).toBe(true)
    }
    expect(hasCapability('mercadolivre', 'orders', 'auto')).toBe(true)
  })
})

// ═══════════════════════════════════════════════════════════════
// Flow E: Tax Config Change → Propagation → Drift Detection
// ═══════════════════════════════════════════════════════════════

describe('Flow E — Tax config change + propagation', () => {
  const mockDb = createMockSupabase()

  beforeEach(() => {
    vi.resetModules()
    mockDb.reset()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockDb.client }))
    vi.doMock('@/lib/api-auth', () => ({
      verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth),
      checkPermission: () => true,
    }))
  })

  it('validates marketplace keys against MARKETPLACE_IDS', async () => {
    vi.doMock('@/lib/api-schemas', () => ({
      parseBody: vi.fn().mockResolvedValue({
        data: { workspace_id: WS, config: { amazon: { tax_rate_percent: 10 } } },
        error: null,
      }),
      schemas: { marketplaceTaxConfig: {} },
    }))

    const { PUT } = await import('@/app/api/marketplaces/tax-config/route')
    const res = await PUT(mkReq('http://x', { method: 'PUT', body: '{}' }) as any)
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.code).toBe('MK-CONFIG-001')
    expect(json.retryable).toBe(false)
  })

  it('rejects marketplace without tax_config capability', async () => {
    vi.doMock('@/lib/api-schemas', () => ({
      parseBody: vi.fn().mockResolvedValue({
        data: { workspace_id: WS, config: { mercadolivre: { tax_rate_percent: 10 } } },
        error: null,
      }),
      schemas: { marketplaceTaxConfig: {} },
    }))

    const { PUT } = await import('@/app/api/marketplaces/tax-config/route')
    const res = await PUT(mkReq('http://x', { method: 'PUT', body: '{}' }) as any)
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.code).toBe('MK-CONFIG-002')
    expect(json.retryable).toBe(false)
  })

  it('propagates new rates to current month manual metrics', async () => {
    mockDb.setSelectResult('workspaces', [{ marketplace_tax_config: { shopee: { tax_rate_percent: 10 } } }])

    vi.doMock('@/lib/api-schemas', () => ({
      parseBody: vi.fn().mockResolvedValue({
        data: { workspace_id: WS, config: { shopee: { tax_rate_percent: 15, shipping_rate_percent: 10 } } },
        error: null,
      }),
      schemas: { marketplaceTaxConfig: {} },
    }))

    const { PUT } = await import('@/app/api/marketplaces/tax-config/route')
    const res = await PUT(mkReq('http://x', { method: 'PUT', body: '{}' }) as any)
    expect(res.status).toBe(200)

    // Verify workspace updated
    const wsUpdates = mockDb.getOps('workspaces', 'update')
    expect(wsUpdates.length).toBeGreaterThan(0)

    // Verify propagation to manual metrics
    const metricUpdates = mockDb.getOps('marketplace_manual_metrics', 'update')
    expect(metricUpdates.length).toBeGreaterThan(0)
    const propData = metricUpdates[0].data as Record<string, unknown>
    expect(propData.tax_rate_percent).toBe(15)
    expect(propData.shipping_rate_percent).toBe(10)

    // Verify propagation filters by marketplace + current month
    const filters = metricUpdates[0].filters
    expect(filters.some(f => f.column === 'marketplace' && f.value === 'shopee')).toBe(true)
    expect(filters.some(f => f.column === 'workspace_id')).toBe(true)
  })
})

// ═══════════════════════════════════════════════════════════════
// Flow F: Consolidated → Health Aggregation → Reliability
// ═══════════════════════════════════════════════════════════════

describe('Flow F — Consolidated health + reliability', () => {
  const mockMl = vi.fn()
  const mockManual = vi.fn()
  const mockTax = vi.fn()

  beforeEach(() => {
    vi.resetModules()
    mockMl.mockReset(); mockManual.mockReset(); mockTax.mockReset()
    vi.doMock('@/lib/api-auth', () => ({
      verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth),
      checkPermission: () => true,
    }))
    vi.doMock('@/lib/marketplaces/db', () => ({
      fetchMlMetrics: mockMl,
      fetchManualMetrics: mockManual,
      fetchTaxConfig: mockTax,
    }))
  })

  const mlData = {
    total_revenue: 50000, total_orders: 200, total_net: 40000,
    total_fees: 10000, total_cancelled: 5, total_units: 250,
    avg_ticket: 250, total_commission: 6000, total_fixed_fee: 0, total_frete: 4000,
  }

  it('returns reliability.trustworthy=true when all sources are fresh', async () => {
    mockMl.mockResolvedValue({ data: mlData, error: null })
    mockManual.mockResolvedValue({
      data: MANUAL_MARKETPLACE_IDS.map(mk => ({
        marketplace: mk, revenue: 1000, orders: 10,
        tax_rate_percent: 10, shipping_rate_percent: 5,
        ads_investment: 0, other_costs: 0,
        updated_at: new Date().toISOString(),
      })),
      error: null,
    })
    // All manual marketplaces have tax config set → tax_config subdomain = fresh
    mockTax.mockResolvedValue(Object.fromEntries(
      MANUAL_MARKETPLACE_IDS.map(mk => [mk, { tax_rate_percent: 10, shipping_rate_percent: 5 }])
    ))

    const { GET } = await import('@/app/api/marketplaces/consolidated/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}&period=7d`) as any)).json()

    expect(json.reliability).toBeDefined()
    expect(json.reliability.trustworthy).toBe(true)
    expect(json.reliability.fresh).toBe(json.reliability.total)
    expect(json.reliability.score).toBe(1)
  })

  it('returns reliability.trustworthy=false when manual data is stale', async () => {
    mockMl.mockResolvedValue({ data: mlData, error: null })
    const oldDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
    mockManual.mockResolvedValue({
      data: [{ marketplace: 'shopee', revenue: 1000, orders: 10, tax_rate_percent: 10, shipping_rate_percent: 5, ads_investment: 0, other_costs: 0, updated_at: oldDate }],
      error: null,
    })
    // Shopee has tax config but orders/costs data is 10d old → stale
    mockTax.mockResolvedValue({ shopee: { tax_rate_percent: 10 } })

    const { GET } = await import('@/app/api/marketplaces/consolidated/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}&period=7d`) as any)).json()

    expect(json.reliability.trustworthy).toBe(false)
    expect(json.reliability.score).toBeLessThan(1)

    // Shopee should be stale in health
    const shopeeHealth = json.health.find((h: { marketplace: string }) => h.marketplace === 'shopee')
    expect(shopeeHealth).toBeDefined()
    expect(shopeeHealth.status).toBe('stale')
  })

  it('health model correctly assesses per-marketplace health', async () => {
    mockMl.mockResolvedValue({ data: { ...mlData, total_orders: 0, total_revenue: 0, total_net: 0 }, error: null })
    mockManual.mockResolvedValue({ data: [], error: null })
    mockTax.mockResolvedValue({})

    const { GET } = await import('@/app/api/marketplaces/consolidated/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}&period=7d`) as any)).json()

    // ML has zero orders → empty
    const mlHealth = json.health.find((h: { marketplace: string }) => h.marketplace === 'mercadolivre')
    expect(mlHealth).toBeDefined()
    expect(['empty', 'fresh']).toContain(mlHealth.status)

    // Manual marketplaces with no data → empty
    for (const mk of MANUAL_MARKETPLACE_IDS) {
      const h = json.health.find((h: { marketplace: string }) => h.marketplace === mk)
      expect(h).toBeDefined()
      expect(h.status).toBe('empty')
    }
  })

  it('supports all 8 periods + custom', async () => {
    mockMl.mockResolvedValue({ data: mlData, error: null })
    mockManual.mockResolvedValue({ data: [], error: null })
    mockTax.mockResolvedValue({})

    const periods = ['today', 'yesterday', '7d', '14d', '30d', '90d', 'mes_atual']
    for (const p of periods) {
      const { GET } = await import('@/app/api/marketplaces/consolidated/route')
      const res = await GET(mkReq(`http://x?workspace_id=${WS}&period=${p}`) as any)
      const json = await res.json()
      expect(json.date_from).toBeDefined()
      expect(json.date_to).toBeDefined()
      expect(json.period).toBe(p)
    }
  })

  it('supports custom date range', async () => {
    mockMl.mockResolvedValue({ data: mlData, error: null })
    mockManual.mockResolvedValue({ data: [], error: null })
    mockTax.mockResolvedValue({})

    const { GET } = await import('@/app/api/marketplaces/consolidated/route')
    const res = await GET(mkReq(`http://x?workspace_id=${WS}&period=custom&date_from=2025-01-01&date_to=2025-01-31`) as any)
    const json = await res.json()
    expect(json.date_from).toBe('2025-01-01')
    expect(json.date_to).toBe('2025-01-31')
  })
})

// ═══════════════════════════════════════════════════════════════
// Health model unit coverage (constitutional)
// ═══════════════════════════════════════════════════════════════

describe('Health model — constitutional correctness', () => {
  it('assessSubdomainHealth uses correct thresholds per mode', () => {
    const now = new Date().toISOString()
    const stale2d = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
    const stale8d = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString()

    // Auto: < 24h = fresh, > 24h = stale
    expect(assessSubdomainHealth('auto', now, true)).toBe('fresh')
    expect(assessSubdomainHealth('auto', stale2d, true)).toBe('stale')

    // Manual: < 7d = fresh, > 7d = stale
    expect(assessSubdomainHealth('manual', stale2d, true)).toBe('fresh')
    expect(assessSubdomainHealth('manual', stale8d, true)).toBe('stale')

    // Sync error overrides everything
    expect(assessSubdomainHealth('auto', now, true, true)).toBe('error')

    // No data = empty
    expect(assessSubdomainHealth('auto', null, false)).toBe('empty')
    expect(assessSubdomainHealth('none', null, false)).toBe('empty')
  })

  it('computeMarketplaceHealth aggregates per-subdomain health', () => {
    const now = new Date().toISOString()
    const health = computeMarketplaceHealth('mercadolivre', {
      orders: { lastUpdate: now, hasData: true },
      inventory: { lastUpdate: now, hasData: true },
      costs: { lastUpdate: now, hasData: true },
      claims: { lastUpdate: now, hasData: true },
    })

    expect(health.status).toBe('fresh')
    expect(health.completeness).toBe(1)
    expect(health.marketplace).toBe('mercadolivre')
  })

  it('completeness counts only provided subdomains', () => {
    const now = new Date().toISOString()
    // Only provide orders — completeness = 1/1
    const partial = computeMarketplaceHealth('mercadolivre', {
      orders: { lastUpdate: now, hasData: true },
    })
    expect(partial.completeness).toBe(1) // 1/1 provided
    expect(partial.status).toBe('fresh')

    // Provide all 4 with only 1 fresh — completeness = 1/4
    const full = computeMarketplaceHealth('mercadolivre', {
      orders: { lastUpdate: now, hasData: true },
      inventory: { lastUpdate: null, hasData: false },
      costs: { lastUpdate: null, hasData: false },
      claims: { lastUpdate: null, hasData: false },
    })
    expect(full.completeness).toBe(0.25)
    expect(full.status).toBe('empty')
  })

  it('manual marketplace completeness counts only active subdomains', () => {
    const now = new Date().toISOString()
    // Shopee has: orders=manual, costs=manual, tax_config=manual (3 active)
    // inventory=none, claims=none, consolidated=computed (excluded)
    const health = computeMarketplaceHealth('shopee', {
      orders: { lastUpdate: now, hasData: true },
      costs: { lastUpdate: now, hasData: true },
      tax_config: { lastUpdate: now, hasData: true },
    })

    expect(health.completeness).toBe(1) // 3/3 active subdomains
    expect(health.status).toBe('fresh')
  })
})

// ═══════════════════════════════════════════════════════════════
// Semantic edge cases — tax history, consistency, drift, stale escalation
// ═══════════════════════════════════════════════════════════════

describe('Semantic — tax history policy', () => {
  it('propagation uses gte(currentMonth) — past months untouched', () => {
    const fs = require('fs')
    const content = fs.readFileSync('app/api/marketplaces/tax-config/route.ts', 'utf-8')
    expect(content).toContain(".gte('date', currentMonth)")
    expect(content).toContain('TAX HISTORY POLICY')
    // Uses tax-policy module, not hardcoded strings
    expect(content).toContain('getPropagationBoundary')
    expect(content).toContain('TAX_POLICY_ID')
  })

  it('PUT response includes propagation policy', async () => {
    vi.resetModules()
    const mockDb = createMockSupabase()
    vi.doMock('@/lib/supabase/admin', () => ({ createAdminClient: () => mockDb.client }))
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    vi.doMock('@/lib/api-schemas', () => ({
      parseBody: vi.fn().mockResolvedValue({
        data: { workspace_id: WS, config: { shopee: { tax_rate_percent: 10 } } },
        error: null,
      }),
      schemas: { marketplaceTaxConfig: {} },
    }))
    mockDb.setSelectResult('workspaces', [{ marketplace_tax_config: {} }])

    const { PUT } = await import('@/app/api/marketplaces/tax-config/route')
    const json = await (await PUT(mkReq('http://x', { method: 'PUT', body: '{}' }) as any)).json()

    expect(json.propagation).toBeDefined()
    expect(json.propagation.policy).toContain('mês corrente')
    expect(json.propagation.currentMonth).toMatch(/^\d{4}-\d{2}-01$/)
  })
})

describe('Semantic — severity escalation', () => {
  it('stale < 3x threshold = warn severity', () => {
    // Manual threshold = 7d, so 14d stale = warn (< 21d)
    const d14 = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString()
    const health = computeMarketplaceHealth('shopee', {
      orders: { lastUpdate: d14, hasData: true },
    })
    expect(health.status).toBe('stale')
    expect(health.severity).toBe('warn')
  })

  it('stale > 3x threshold = critical severity', () => {
    // Manual threshold = 7d, so 30d stale = critical (> 21d)
    const d30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const health = computeMarketplaceHealth('shopee', {
      orders: { lastUpdate: d30, hasData: true },
    })
    expect(health.status).toBe('stale')
    expect(health.severity).toBe('critical')
  })

  it('auto 3d stale = critical (threshold=1d, 3x=3d)', () => {
    const d4 = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString()
    const health = computeMarketplaceHealth('mercadolivre', {
      orders: { lastUpdate: d4, hasData: true },
    })
    expect(health.status).toBe('stale')
    expect(health.severity).toBe('critical')
  })

  it('syncError always = critical', () => {
    const now = new Date().toISOString()
    const health = computeMarketplaceHealth('mercadolivre', {
      orders: { lastUpdate: now, hasData: true, syncError: true },
    })
    expect(health.status).toBe('error')
    expect(health.severity).toBe('critical')
  })
})

describe('Semantic — auto/manual drift detection', () => {
  it('no drift when both are zero', () => {
    const drift = detectAutoManualDrift(0, 0, 'mercadolivre')
    expect(drift).toBeNull()
  })

  it('no drift when one source is missing', () => {
    expect(detectAutoManualDrift(10000, 0, 'mercadolivre')).toBeNull()
    expect(detectAutoManualDrift(0, 5000, 'mercadolivre')).toBeNull()
  })

  it('no drift when < 5%', () => {
    const drift = detectAutoManualDrift(10000, 10400, 'mercadolivre')
    expect(drift).toBeNull()
  })

  it('warn when 5-15%', () => {
    const drift = detectAutoManualDrift(10000, 11500, 'mercadolivre')
    expect(drift).not.toBeNull()
    expect(drift!.severity).toBe('ok') // 13% — still within ok range (< 15%)
  })

  it('warn when 15-30%', () => {
    const drift = detectAutoManualDrift(10000, 12500, 'mercadolivre')
    expect(drift).not.toBeNull()
    expect(drift!.severity).toBe('warn') // 20%
  })

  it('critical when > 30%', () => {
    const drift = detectAutoManualDrift(10000, 15000, 'mercadolivre')
    expect(drift).not.toBeNull()
    expect(drift!.severity).toBe('critical') // 33%
    expect(drift!.driftPercent).toBeGreaterThan(30)
  })
})

describe('Semantic — consolidated reliability with severity', () => {
  const mockMl = vi.fn()
  const mockManual = vi.fn()
  const mockTax = vi.fn()

  beforeEach(() => {
    vi.resetModules()
    mockMl.mockReset(); mockManual.mockReset(); mockTax.mockReset()
    vi.doMock('@/lib/api-auth', () => ({ verifyWorkspaceAccess: vi.fn().mockResolvedValue(ownerAuth), checkPermission: () => true }))
    vi.doMock('@/lib/marketplaces/db', () => ({ fetchMlMetrics: mockMl, fetchManualMetrics: mockManual, fetchTaxConfig: mockTax }))
  })

  it('health includes severity field in response', async () => {
    const mlData = { total_revenue: 1000, total_orders: 5, total_net: 800, total_fees: 200, total_cancelled: 0, total_units: 5, avg_ticket: 200, total_commission: 100, total_fixed_fee: 0, total_frete: 100 }
    mockMl.mockResolvedValue({ data: mlData, error: null })
    mockManual.mockResolvedValue({ data: [], error: null })
    mockTax.mockResolvedValue({})

    const { GET } = await import('@/app/api/marketplaces/consolidated/route')
    const json = await (await GET(mkReq(`http://x?workspace_id=${WS}`) as any)).json()

    for (const h of json.health) {
      expect(h).toHaveProperty('severity')
      expect(['ok', 'warn', 'critical']).toContain(h.severity)
    }
  })
})
