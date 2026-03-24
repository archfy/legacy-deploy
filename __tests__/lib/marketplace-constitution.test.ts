/* eslint-disable @typescript-eslint/no-unused-vars */
import { describe, it, expect } from 'vitest'
import {
  MARKETPLACE_IDS, SUBDOMAINS, DATA_MODES, CAPABILITY_MODES,
  type MarketplaceId, type Subdomain } from '@/lib/marketplaces/types'
import {
  MARKETPLACE_REGISTRY, getAllMarketplaces, getAutoMarketplaces,
  getManualMarketplaces, isValidMarketplaceId, MANUAL_MARKETPLACE_IDS,
  MARKETPLACE_LABELS, MARKETPLACE_COLORS,
} from '@/lib/marketplaces/marketplace-registry'
import {
  CAPABILITY_MATRIX, hasCapability, getMarketplacesWithSubdomain, getAutoMarketplacesForSubdomain, getManualMarketplacesForSubdomain,
  MATRIX_CELL_COUNT,
} from '@/lib/marketplaces/capabilities'
import {
  assessSubdomainHealth, computeMarketplaceHealth,
} from '@/lib/marketplaces/health-model'
import { __VALIDATE_MARKETPLACE_BLOCK__ } from '@/lib/marketplaces/validate'

// ── §1 Structural validation passes ──

describe('Marketplace Block — structural validation', () => {
  it('__VALIDATE_MARKETPLACE_BLOCK__ passes all checks', () => {
    const result = __VALIDATE_MARKETPLACE_BLOCK__()
    const failed = result.checks.filter((c) => !c.passed)
    if (failed.length > 0) {
      console.error('Failed checks:', failed)
    }
    expect(result.passed).toBe(true)
    expect(failed).toHaveLength(0)
  })

  it('validates at least 30 checks (5 marketplaces x 6 subdomains + structural)', () => {
    const result = __VALIDATE_MARKETPLACE_BLOCK__()
    expect(result.checks.length).toBeGreaterThanOrEqual(30)
  })
})

// ── §2 Registry completeness ──

describe('Marketplace Block — registry', () => {
  it('has exactly 5 marketplace IDs', () => {
    expect(MARKETPLACE_IDS).toHaveLength(5)
  })

  it('has 6 subdomains', () => {
    expect(SUBDOMAINS).toHaveLength(6)
  })

  it('registry has entry for every ID', () => {
    for (const id of MARKETPLACE_IDS) {
      expect(MARKETPLACE_REGISTRY[id]).toBeDefined()
      expect(MARKETPLACE_REGISTRY[id].id).toBe(id)
    }
  })

  it('every entry has non-empty display_name and 2-char icon', () => {
    for (const entry of getAllMarketplaces()) {
      expect(entry.display_name.length).toBeGreaterThan(0)
      expect(entry.ui.icon).toHaveLength(2)
      expect(entry.ui.color).toMatch(/^#/)
    }
  })

  it('mercadolivre is the only auto marketplace', () => {
    const auto = getAutoMarketplaces()
    expect(auto).toHaveLength(1)
    expect(auto[0].id).toBe('mercadolivre')
  })

  it('4 manual/coming_soon marketplaces', () => {
    const manual = getManualMarketplaces()
    expect(manual).toHaveLength(4)
    expect(manual.map((m) => m.id).sort()).toEqual(['magalu', 'netshoes', 'shopee', 'tiktok_shop'])
  })

  it('MANUAL_MARKETPLACE_IDS excludes auto', () => {
    expect(MANUAL_MARKETPLACE_IDS).not.toContain('mercadolivre')
    expect(MANUAL_MARKETPLACE_IDS).toHaveLength(4)
  })

  it('isValidMarketplaceId works', () => {
    expect(isValidMarketplaceId('mercadolivre')).toBe(true)
    expect(isValidMarketplaceId('shopee')).toBe(true)
    expect(isValidMarketplaceId('amazon')).toBe(false)
    expect(isValidMarketplaceId('')).toBe(false)
  })

  it('MARKETPLACE_LABELS has all 5', () => {
    expect(Object.keys(MARKETPLACE_LABELS)).toHaveLength(5)
    expect(MARKETPLACE_LABELS.mercadolivre).toBe('Mercado Livre')
    expect(MARKETPLACE_LABELS.tiktok_shop).toBe('TikTok Shop')
  })

  it('MARKETPLACE_COLORS has all 5', () => {
    expect(Object.keys(MARKETPLACE_COLORS)).toHaveLength(5)
    for (const id of MARKETPLACE_IDS) {
      expect(MARKETPLACE_COLORS[id].color).toMatch(/^#/)
      expect(MARKETPLACE_COLORS[id].icon).toHaveLength(2)
    }
  })
})

// ── §3 Capabilities ──

describe('Marketplace Block — capabilities', () => {
  it('matrix has 30 cells (5x6)', () => {
    expect(MATRIX_CELL_COUNT).toBe(30)
  })

  it('every cell has a valid CapabilityMode', () => {
    const validModes = new Set(CAPABILITY_MODES)
    for (const id of MARKETPLACE_IDS) {
      for (const sub of SUBDOMAINS) {
        expect(validModes.has(CAPABILITY_MATRIX[id][sub])).toBe(true)
      }
    }
  })

  it('mercadolivre has auto for orders, inventory, costs, claims', () => {
    expect(hasCapability('mercadolivre', 'orders', 'auto')).toBe(true)
    expect(hasCapability('mercadolivre', 'inventory', 'auto')).toBe(true)
    expect(hasCapability('mercadolivre', 'costs', 'auto')).toBe(true)
    expect(hasCapability('mercadolivre', 'claims', 'auto')).toBe(true)
  })

  it('manual marketplaces have manual for orders but none for inventory', () => {
    for (const id of MANUAL_MARKETPLACE_IDS) {
      expect(hasCapability(id, 'orders', 'manual')).toBe(true)
      expect(hasCapability(id, 'inventory')).toBe(false) // none
    }
  })

  it('all marketplaces have consolidated = computed', () => {
    for (const id of MARKETPLACE_IDS) {
      expect(hasCapability(id, 'consolidated', 'computed')).toBe(true)
    }
  })

  it('getMarketplacesWithSubdomain returns correct sets', () => {
    expect(getMarketplacesWithSubdomain('inventory')).toEqual(['mercadolivre'])
    expect(getMarketplacesWithSubdomain('orders')).toHaveLength(5)
    expect(getMarketplacesWithSubdomain('claims')).toEqual(['mercadolivre'])
  })

  it('getAutoMarketplacesForSubdomain vs getManualMarketplacesForSubdomain', () => {
    expect(getAutoMarketplacesForSubdomain('orders')).toEqual(['mercadolivre'])
    expect(getManualMarketplacesForSubdomain('orders')).toHaveLength(4)
    expect(getAutoMarketplacesForSubdomain('inventory')).toEqual(['mercadolivre'])
    expect(getManualMarketplacesForSubdomain('inventory')).toHaveLength(0)
  })
})

// ── §4 Auto marketplace must have integration_provider ──

describe('Marketplace Block — auto/manual policy', () => {
  it('auto marketplace has integration_provider set', () => {
    expect(MARKETPLACE_REGISTRY.mercadolivre.integration_provider).toBe('mercadolivre')
  })

  it('manual/coming_soon marketplaces have no integration_provider', () => {
    for (const id of MANUAL_MARKETPLACE_IDS) {
      expect(MARKETPLACE_REGISTRY[id].integration_provider).toBeNull()
    }
  })

  it('auto marketplace has RPCs defined', () => {
    expect(MARKETPLACE_REGISTRY.mercadolivre.rpcs.length).toBeGreaterThan(0)
    expect(MARKETPLACE_REGISTRY.mercadolivre.rpcs).toContain('get_ml_metrics')
  })

  it('manual marketplaces have no RPCs', () => {
    for (const id of MANUAL_MARKETPLACE_IDS) {
      expect(MARKETPLACE_REGISTRY[id].rpcs).toHaveLength(0)
    }
  })

  it('auto marketplace has auto_orders table', () => {
    expect(MARKETPLACE_REGISTRY.mercadolivre.tables.auto_orders).toBe('ml_orders')
  })

  it('all marketplaces have manual_metrics table', () => {
    for (const id of MARKETPLACE_IDS) {
      expect(MARKETPLACE_REGISTRY[id].tables.manual_metrics).toBe('marketplace_manual_metrics')
    }
  })

  it('data_mode is one of auto | manual | coming_soon', () => {
    const validModes = new Set(DATA_MODES)
    for (const id of MARKETPLACE_IDS) {
      expect(validModes.has(MARKETPLACE_REGISTRY[id].data_mode)).toBe(true)
    }
  })
})

// ── §5 Health model ──

describe('Marketplace Block — health model', () => {
  it('assessSubdomainHealth: fresh auto data (< 24h)', () => {
    const now = new Date().toISOString()
    expect(assessSubdomainHealth('auto', now, true)).toBe('fresh')
  })

  it('assessSubdomainHealth: stale auto data (> 24h)', () => {
    const old = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
    expect(assessSubdomainHealth('auto', old, true)).toBe('stale')
  })

  it('assessSubdomainHealth: fresh manual data (< 7d)', () => {
    const recent = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
    expect(assessSubdomainHealth('manual', recent, true)).toBe('fresh')
  })

  it('assessSubdomainHealth: stale manual data (> 7d)', () => {
    const old = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
    expect(assessSubdomainHealth('manual', old, true)).toBe('stale')
  })

  it('assessSubdomainHealth: empty when no data', () => {
    expect(assessSubdomainHealth('auto', null, false)).toBe('empty')
    expect(assessSubdomainHealth('manual', null, false)).toBe('empty')
  })

  it('assessSubdomainHealth: error when syncError', () => {
    expect(assessSubdomainHealth('auto', new Date().toISOString(), true, true)).toBe('error')
  })

  it('assessSubdomainHealth: none capability returns empty', () => {
    expect(assessSubdomainHealth('none', null, false)).toBe('empty')
  })

  it('computeMarketplaceHealth: full fresh ML', () => {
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

  it('computeMarketplaceHealth: partial provided = partial assessment', () => {
    const now = new Date().toISOString()
    // Only provide orders — only that subdomain is assessed
    const partial = computeMarketplaceHealth('mercadolivre', {
      orders: { lastUpdate: now, hasData: true },
    })
    expect(partial.status).toBe('fresh') // only assessed subdomain is fresh
    expect(partial.completeness).toBe(1) // 1/1 provided

    // Provide all 4 — 1 fresh out of 4
    const full = computeMarketplaceHealth('mercadolivre', {
      orders: { lastUpdate: now, hasData: true },
      inventory: { lastUpdate: null, hasData: false },
      costs: { lastUpdate: null, hasData: false },
      claims: { lastUpdate: null, hasData: false },
    })
    expect(full.status).toBe('empty')
    expect(full.completeness).toBe(0.25)
  })

  it('computeMarketplaceHealth: manual marketplace with data', () => {
    const recent = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
    const health = computeMarketplaceHealth('shopee', {
      orders: { lastUpdate: recent, hasData: true },
      costs: { lastUpdate: recent, hasData: true },
      tax_config: { lastUpdate: recent, hasData: true },
    })
    expect(health.status).toBe('fresh')
    expect(health.completeness).toBe(1) // all non-none/computed subdomains filled
  })

  it('computeMarketplaceHealth: sync error propagates', () => {
    const now = new Date().toISOString()
    const health = computeMarketplaceHealth('mercadolivre', {
      orders: { lastUpdate: now, hasData: true, syncError: true },
      inventory: { lastUpdate: now, hasData: true },
      costs: { lastUpdate: now, hasData: true },
      claims: { lastUpdate: now, hasData: true },
    })
    expect(health.status).toBe('error')
  })
})

// ── §6 Relationship with Block 1 coming-soon ──

describe('Marketplace Block — Block 1 relationship', () => {
  it('coming_soon marketplaces match Block 1 COMING_SOON_PROVIDERS', async () => {
    const { COMING_SOON_PROVIDERS } = await import('@/lib/integrations/coming-soon')
    const comingSoonIds = COMING_SOON_PROVIDERS.map((p) => p.id)
    const mkComingSoon = MARKETPLACE_IDS.filter((id) => MARKETPLACE_REGISTRY[id].data_mode === 'coming_soon')

    // Every coming_soon marketplace should be in Block 1 coming-soon
    for (const id of mkComingSoon) {
      expect(comingSoonIds).toContain(id)
    }
  })

  it('auto marketplace integration_provider exists in Block 1 PROVIDER_IDS', async () => {
    const { PROVIDER_IDS } = await import('@/lib/integrations/types')
    const autoMks = getAutoMarketplaces()
    for (const mk of autoMks) {
      expect((PROVIDER_IDS as readonly string[]).includes(mk.integration_provider!)).toBe(true)
    }
  })

  it('tiktok_shop is manual (not coming_soon) — no Block 1 counterpart', () => {
    expect(MARKETPLACE_REGISTRY.tiktok_shop.data_mode).toBe('manual')
    expect(MARKETPLACE_REGISTRY.tiktok_shop.integration_provider).toBeNull()
  })
})
