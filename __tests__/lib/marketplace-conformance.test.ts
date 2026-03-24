import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

const ROOT = join(__dirname, '..', '..')
const read = (p: string) => readFileSync(join(ROOT, p), 'utf-8')

// ── §1 No hardcoded marketplace lists in routes ──

describe('Marketplace conformance — no hardcoded lists', () => {
  it('consolidated/route.ts imports MANUAL_MARKETPLACE_IDS from registry', () => {
    const content = read('app/api/marketplaces/consolidated/route.ts')
    expect(content).toContain('MANUAL_MARKETPLACE_IDS')
    expect(content).not.toContain("'shopee', 'magalu', 'netshoes', 'tiktok_shop'")
  })

  it('manual-entry/route.ts imports MANUAL_MARKETPLACE_IDS from registry', () => {
    const content = read('app/api/marketplaces/manual-entry/route.ts')
    expect(content).toContain('MANUAL_MARKETPLACE_IDS')
    expect(content).not.toContain("'shopee', 'magalu', 'netshoes', 'tiktok_shop'].includes")
  })

  it('MarketplaceConsolidated.tsx imports from registry', () => {
    const content = read('components/dashboard/MarketplaceConsolidated.tsx')
    expect(content).toContain("from '@/lib/marketplaces/marketplace-registry'")
    expect(content).not.toContain("mercadolivre: { name: 'Mercado Livre'")
  })

  it('MarketplacesClient.tsx imports from registry (not Block 1)', () => {
    const content = read('app/(student)/marketplaces/MarketplacesClient.tsx')
    expect(content).toContain("from '@/lib/marketplaces/marketplace-registry'")
    expect(content).not.toContain("from '@/lib/integrations/provider-registry'")
    expect(content).not.toContain("{ id: 'shopee', name: 'Shopee'")
  })
})

// ── §2 No duplicated utility functions ──

describe('Marketplace conformance — shared utils', () => {
  it('consolidated/route.ts uses getConsolidatedDateRange from shared utils', () => {
    const content = read('app/api/marketplaces/consolidated/route.ts')
    expect(content).toContain("from '@/lib/marketplaces/utils'")
    expect(content).not.toContain('function toYMD')
    expect(content).not.toContain('function getDateRange')
  })

  it('MarketplacesClient.tsx uses toYMD and formatBRL from shared utils', () => {
    const content = read('app/(student)/marketplaces/MarketplacesClient.tsx')
    expect(content).toContain("from '@/lib/marketplaces/utils'")
    expect(content).not.toMatch(/^function toYMD/m)
    expect(content).not.toMatch(/^function formatBRL/m)
  })

  it('MarketplaceConsolidated.tsx uses formatBRL from shared utils', () => {
    const content = read('components/dashboard/MarketplaceConsolidated.tsx')
    expect(content).toContain("from '@/lib/marketplaces/utils'")
    expect(content).not.toMatch(/^function formatBRL/m)
  })
})

// ── §3 Zod validation on all POST/PUT routes ──

describe('Marketplace conformance — input validation', () => {
  const routes = [
    'app/api/marketplaces/orders/route.ts',
    'app/api/marketplaces/manual-costs/route.ts',
    'app/api/marketplaces/manual-entry/route.ts',
    'app/api/marketplaces/tax-config/route.ts',
  ]

  it.each(routes)('%s uses parseBody with a schema', (route) => {
    const content = read(route)
    expect(content).toContain('parseBody')
  })
})

// ── §4 Permission checks on write routes ──

describe('Marketplace conformance — permissions', () => {
  it('manual-costs POST checks marketplaces permission', () => {
    const content = read('app/api/marketplaces/manual-costs/route.ts')
    expect(content).toContain("checkPermission(auth, 'marketplaces')")
  })

  it('tax-config PUT checks marketplaces permission', () => {
    const content = read('app/api/marketplaces/tax-config/route.ts')
    expect(content).toContain("checkPermission(auth, 'marketplaces')")
  })

  it('manual-entry POST checks marketplaces permission', () => {
    const content = read('app/api/marketplaces/manual-entry/route.ts')
    expect(content).toContain('checkPermission')
  })
})

// ── §5 onConflict correctness ──

describe('Marketplace conformance — onConflict', () => {
  it('manual-entry uses workspace_id,marketplace,date (not colon syntax in onConflict)', () => {
    const content = read('app/api/marketplaces/manual-entry/route.ts')
    expect(content).toContain("onConflict: 'workspace_id,marketplace,date'")
    expect(content).not.toContain("onConflict: 'workspace_id:")
  })

  it('manual-costs onConflict is in db.ts (not in route)', () => {
    const content = read('lib/marketplaces/db.ts')
    expect(content).toContain("onConflict: 'workspace_id,month'")
  })
})

// ── §6 Constitution governs runtime ──

describe('Marketplace conformance — constitution governs runtime', () => {
  it('consolidated route imports hasCapability from capabilities module', () => {
    const content = read('app/api/marketplaces/consolidated/route.ts')
    expect(content).toContain("from '@/lib/marketplaces/capabilities'")
    expect(content).toContain('hasCapability')
  })

  it('consolidated route imports computeMarketplaceHealth from health model', () => {
    const content = read('app/api/marketplaces/consolidated/route.ts')
    expect(content).toContain("from '@/lib/marketplaces/health-model'")
    expect(content).toContain('computeMarketplaceHealth')
  })

  it('consolidated route uses hasCapability to gate ML auto data', () => {
    const content = read('app/api/marketplaces/consolidated/route.ts')
    expect(content).toContain("hasCapability('mercadolivre', 'orders', 'auto')")
  })

  it('consolidated route returns health alongside marketplace data', () => {
    const content = read('app/api/marketplaces/consolidated/route.ts')
    expect(content).toContain('health,')
    expect(content).toContain('computeMarketplaceHealth(mkId')
  })

  it('consolidated route imports MARKETPLACE_REGISTRY for health computation', () => {
    const content = read('app/api/marketplaces/consolidated/route.ts')
    expect(content).toContain('MARKETPLACE_REGISTRY')
  })
})

// ── §7 Zero as any in routes — typed DB helpers ──

describe('Marketplace conformance — type safety', () => {
  const routes = [
    'app/api/marketplaces/consolidated/route.ts',
    'app/api/marketplaces/orders/route.ts',
    'app/api/marketplaces/manual-costs/route.ts',
    'app/api/marketplaces/manual-entry/route.ts',
    'app/api/marketplaces/tax-config/route.ts',
    'app/api/marketplaces/inventory/route.ts',
  ]

  it.each(routes)('%s has zero "as any" casts', (route) => {
    const content = read(route)
    expect(content).not.toContain('as any')
  })

  it('consolidated route uses fetchMlMetrics from db.ts', () => {
    const content = read('app/api/marketplaces/consolidated/route.ts')
    expect(content).toContain("from '@/lib/marketplaces/db'")
    expect(content).toContain('fetchMlMetrics')
    expect(content).toContain('fetchManualMetrics')
    expect(content).toContain('fetchTaxConfig')
  })

  it('orders route uses fetchMlMetrics + fetchMlTopProducts from db.ts', () => {
    const content = read('app/api/marketplaces/orders/route.ts')
    expect(content).toContain("from '@/lib/marketplaces/db'")
    expect(content).toContain('fetchMlMetrics')
    expect(content).toContain('fetchMlTopProducts')
  })

  it('db.ts concentrates the single type cast', () => {
    const content = read('lib/marketplaces/db.ts')
    expect(content).toContain('as unknown as BroadClient')
    // Only one cast location
    const castCount = (content.match(/as unknown as BroadClient/g) || []).length
    expect(castCount).toBe(1)
  })
})

// ── §8 UI decomposition ──

describe('Marketplace conformance — UI decomposition', () => {
  it('MarketplacesClient.tsx is under 450 lines (thin orchestrator)', () => {
    const content = read('app/(student)/marketplaces/MarketplacesClient.tsx')
    const lines = content.split('\n').length
    expect(lines).toBeLessThan(450)
  })

  it('MlVendasView.tsx exists and exports default component', () => {
    const content = read('app/(student)/marketplaces/MlVendasView.tsx')
    expect(content).toContain('export default function MlVendasView')
  })

  it('MlEstoqueView.tsx exists and exports default component', () => {
    const content = read('app/(student)/marketplaces/MlEstoqueView.tsx')
    expect(content).toContain('export default function MlEstoqueView')
  })

  it('MarketplaceComponents.tsx exports reusable sub-components', () => {
    const content = read('app/(student)/marketplaces/MarketplaceComponents.tsx')
    const expected = ['SectionTitle', 'KPICard', 'AutoCostCard', 'ManualCostCard', 'TotalCostCard', 'SortableHeader', 'HealthBar', 'ResultCard']
    for (const name of expected) {
      expect(content).toContain(name)
    }
  })

  it('marketplace-ui-types.ts exports shared types and constants', () => {
    const content = read('app/(student)/marketplaces/marketplace-ui-types.ts')
    expect(content).toContain('export type Metrics')
    expect(content).toContain('export type ManualCosts')
    expect(content).toContain('export const PERIODS')
    expect(content).toContain('export const EMPTY_METRICS')
  })

  it('orchestrator imports from extracted files (not inline)', () => {
    const content = read('app/(student)/marketplaces/MarketplacesClient.tsx')
    expect(content).toContain("from './MlVendasView'")
    expect(content).toContain("from './MlEstoqueView'")
    expect(content).toContain("from './marketplace-ui-types'")
    // Should NOT contain inline sub-component definitions
    expect(content).not.toContain('function SectionTitle')
    expect(content).not.toContain('function KPICard')
    expect(content).not.toContain('function HealthBar')
  })
})

// ── §9 Full governance: every file derives from registry ──

describe('Marketplace conformance — full governance', () => {
  it('page.tsx uses db.ts helpers (zero direct Supabase calls)', () => {
    const content = read('app/(student)/marketplaces/page.tsx')
    expect(content).toContain("from '@/lib/marketplaces/db'")
    expect(content).toContain('isAutoMarketplaceConnected')
    expect(content).toContain('fetchMlClaims')
    expect(content).toContain('fetchInventorySummary')
    expect(content).not.toContain(".from('ml_")
  })

  it('inventory/route.ts uses db.ts helper (zero table casts)', () => {
    const content = read('app/api/marketplaces/inventory/route.ts')
    expect(content).toMatch(/from ['"]@\/lib\/marketplaces\/db['"]/)
    expect(content).toContain('fetchInventoryItems')
    expect(content).not.toContain(".from(")
  })

  it('manual-costs/route.ts uses db.ts helpers (zero table casts)', () => {
    const content = read('app/api/marketplaces/manual-costs/route.ts')
    expect(content).toContain("from '@/lib/marketplaces/db'")
    expect(content).toContain('fetchManualCosts')
    expect(content).toContain('upsertManualCosts')
    expect(content).not.toContain(".from(")
  })
})

// ── §10 Observability wired ──

describe('Marketplace conformance — observability', () => {
  const observedRoutes = [
    'app/api/marketplaces/consolidated/route.ts',
    'app/api/marketplaces/manual-entry/route.ts',
    'app/api/marketplaces/manual-costs/route.ts',
    'app/api/marketplaces/tax-config/route.ts',
  ]

  it.each(observedRoutes)('%s imports from observability', (route) => {
    const content = read(route)
    expect(content).toMatch(/from ['"]@\/lib\/marketplaces\/observability['"]/)
  })

  it('consolidated logs consolidation + health', () => {
    const content = read('app/api/marketplaces/consolidated/route.ts')
    expect(content).toContain('logConsolidationTelemetry(')
    expect(content).toContain('logHealthAssessment(')
  })

  it('tax-config logs drift detection', () => {
    const content = read('app/api/marketplaces/tax-config/route.ts')
    expect(content).toContain('logTaxConfigChange(')
  })

  it('observability module exists with all helpers', () => {
    const content = read('lib/marketplaces/observability.ts')
    expect(content).toContain('export function logMarketplace')
    expect(content).toContain('export function logConsolidation')
    expect(content).toContain('export function logHealthAssessment')
    expect(content).toContain('export function logManualEntry')
    expect(content).toContain('export function logTaxConfigChange')
    expect(content).toContain('export function logInconsistency')
    expect(content).toContain('export function logConsolidationError')
  })
})

// ── §11 Zero raw console.* in Block 2 runtime ──

describe('Marketplace conformance — zero raw console.*', () => {
  const runtimeFiles = [
    'app/api/marketplaces/consolidated/route.ts',
    'app/api/marketplaces/orders/route.ts',
    'app/api/marketplaces/manual-entry/route.ts',
    'app/api/marketplaces/manual-costs/route.ts',
    'app/api/marketplaces/tax-config/route.ts',
    'app/api/marketplaces/inventory/route.ts',
    'app/(student)/marketplaces/MarketplacesClient.tsx',
    'components/dashboard/MarketplaceConsolidated.tsx',
  ]

  it.each(runtimeFiles)('%s has zero raw console.error/warn/log', (file) => {
    const content = read(file)
    const rawConsole = (content.match(/console\.(error|warn|log)\(/g) || []).length
    expect(rawConsole).toBe(0)
  })

  it('MarketplacesClient imports logMarketplace', () => {
    const content = read('app/(student)/marketplaces/MarketplacesClient.tsx')
    expect(content).toContain("from '@/lib/marketplaces/observability'")
  })

  it('MarketplaceConsolidated imports logMarketplace', () => {
    const content = read('components/dashboard/MarketplaceConsolidated.tsx')
    expect(content).toContain("from '@/lib/marketplaces/observability'")
  })

  it('MarketplaceConsolidated consumes health data from API', () => {
    const content = read('components/dashboard/MarketplaceConsolidated.tsx')
    expect(content).toContain('health')
    expect(content).toContain('healthMap')
    expect(content).toContain('HealthEntry')
  })
})

// ── §12 Health model governs all data routes ──

describe('Marketplace conformance — health model end-to-end', () => {
  it('orders/route.ts uses assessSubdomainHealth', () => {
    const content = read('app/api/marketplaces/orders/route.ts')
    expect(content).toContain('assessSubdomainHealth')
    expect(content).toContain("from '@/lib/marketplaces/health-model'")
  })

  it('inventory/route.ts uses assessSubdomainHealth', () => {
    const content = read('app/api/marketplaces/inventory/route.ts')
    expect(content).toContain('assessSubdomainHealth')
    expect(content).toMatch(/from ['"]@\/lib\/marketplaces\/health-model['"]/)
  })

  it('consolidated/route.ts uses computeMarketplaceHealth', () => {
    const content = read('app/api/marketplaces/consolidated/route.ts')
    expect(content).toContain('computeMarketplaceHealth')
  })

  it('orders returns health in response', () => {
    const content = read('app/api/marketplaces/orders/route.ts')
    expect(content).toContain('health: ordersHealth')
  })

  it('inventory returns health in response', () => {
    const content = read('app/api/marketplaces/inventory/route.ts')
    expect(content).toContain('health }')
  })
})

// ── §13 page.tsx fully governed ──

describe('Marketplace conformance — page.tsx fully governed', () => {
  it('uses db.ts helpers instead of direct Supabase calls', () => {
    const content = read('app/(student)/marketplaces/page.tsx')
    expect(content).toContain("from '@/lib/marketplaces/db'")
    expect(content).toContain('isAutoMarketplaceConnected')
    expect(content).toContain('fetchMlClaims')
    expect(content).toContain('fetchInventorySummary')
    // No direct .from() calls
    expect(content).not.toContain(".from('ml_")
    expect(content).not.toContain(".from('workspace_integrations')")
  })

  it('has observability', () => {
    const content = read('app/(student)/marketplaces/page.tsx')
    expect(content).toContain("from '@/lib/marketplaces/observability'")
    expect(content).toContain('logMarketplace')
  })

  it('no forced table casts', () => {
    const content = read('app/(student)/marketplaces/page.tsx')
    expect(content).not.toContain("as 'ml_")
    expect(content).not.toContain("as 'marketplace_")
  })
})

// ── §14 Zero forced table casts in all routes ──

describe('Marketplace conformance — zero table casts in routes', () => {
  const routes = [
    'app/api/marketplaces/consolidated/route.ts',
    'app/api/marketplaces/orders/route.ts',
    'app/api/marketplaces/manual-entry/route.ts',
    'app/api/marketplaces/manual-costs/route.ts',
    'app/api/marketplaces/tax-config/route.ts',
    'app/api/marketplaces/inventory/route.ts',
  ]

  it.each(routes)('%s has zero forced table casts', (route) => {
    const content = read(route)
    expect(content).not.toContain("as 'ml_")
    expect(content).not.toContain("as 'marketplace_")
  })
})
