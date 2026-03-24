// ═══════════════════════════════════════════════════════════════════════
// __tests__/lib/performance-constitution.test.ts
// Structural constitution test for Block 3 — Performance Intelligence.
// Validates: contract docs, lib contracts, subdomains, capabilities,
//            lifecycle, outputs, route map, page map, refactoring map.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'fs'
import { resolve } from 'path'

// ── Imports from contracts ───────────────────────────────────────────

import {
  PERFORMANCE_BLOCK_NAME,
  SUBDOMAINS,
  METRICAS_CAPABILITIES,
  PERFORMANCE_CAPABILITIES,
  METRICAS_OUTPUTS,
  PERFORMANCE_OUTPUTS,
  LIFECYCLE_STAGES,
  METRICAS_ROUTES,
  METRICAS_PAGES,
  PERFORMANCE_PAGES,
  OUT_OF_SCOPE,
} from '@/lib/performance/contracts'

import {
  INFLUENCERS_CAPABILITIES,
  INFLUENCERS_OUTPUTS,
  INFLUENCERS_LIFECYCLE,
  INFLUENCERS_ROUTES,
  INFLUENCERS_PAGES,
  INFLUENCER_STATUSES,
  RENEWAL_STATUSES,
  SEQUENCE_STATUSES,
} from '@/lib/influencers/contracts'

// ── Helpers ──────────────────────────────────────────────────────────

const ROOT = resolve(__dirname, '..', '..')
const contractDoc = resolve(ROOT, 'docs', 'PERFORMANCE-CONTRACT.md')

function readContract(): string {
  return readFileSync(contractDoc, 'utf-8')
}

// ═════════════════════════════════════════════════════════════════════
// C₁ — Contract document exists
// ═════════════════════════════════════════════════════════════════════

describe('C₁ — PERFORMANCE-CONTRACT.md exists', () => {
  it('docs/PERFORMANCE-CONTRACT.md must exist', () => {
    expect(existsSync(contractDoc)).toBe(true)
  })
})

// ═════════════════════════════════════════════════════════════════════
// C₂ — Subdomains
// ═════════════════════════════════════════════════════════════════════

describe('C₂ — 3 subdomains are defined', () => {
  it('contract exports exactly 3 subdomains', () => {
    expect(SUBDOMAINS).toHaveLength(3)
    expect(SUBDOMAINS).toContain('metricas')
    expect(SUBDOMAINS).toContain('performance')
    expect(SUBDOMAINS).toContain('influencers_ops')
  })

  it('document mentions all 3 subdomains', () => {
    const doc = readContract()
    expect(doc).toContain('Métricas')
    expect(doc).toContain('Performance')
    expect(doc).toContain('Influencers Ops')
  })

  it('block name is Performance Intelligence', () => {
    expect(PERFORMANCE_BLOCK_NAME).toBe('Performance Intelligence')
    const doc = readContract()
    expect(doc).toContain('Performance Intelligence')
  })
})

// ═════════════════════════════════════════════════════════════════════
// C₃ — Capabilities
// ═════════════════════════════════════════════════════════════════════

describe('C₃ — Capabilities exist per subdomain', () => {
  it('Métricas has >= 5 capabilities', () => {
    expect(METRICAS_CAPABILITIES.length).toBeGreaterThanOrEqual(5)
  })

  it('Performance has >= 5 capabilities', () => {
    expect(PERFORMANCE_CAPABILITIES.length).toBeGreaterThanOrEqual(5)
  })

  it('Influencers Ops has >= 8 capabilities', () => {
    expect(INFLUENCERS_CAPABILITIES.length).toBeGreaterThanOrEqual(8)
  })

  it('document contains capabilities section', () => {
    const doc = readContract()
    expect(doc).toContain('Capacidades obrigatórias')
    expect(doc).toContain('load_metrics_dashboard')
    expect(doc).toContain('load_performance_dashboard')
    expect(doc).toContain('list_influencers')
    expect(doc).toContain('track_orders')
    expect(doc).toContain('manage_renewals')
  })
})

// ═════════════════════════════════════════════════════════════════════
// C₄ — Lifecycle
// ═════════════════════════════════════════════════════════════════════

describe('C₄ — Lifecycle is defined', () => {
  it('Métricas/Performance lifecycle has >= 5 stages', () => {
    expect(LIFECYCLE_STAGES.length).toBeGreaterThanOrEqual(5)
  })

  it('Influencers Ops lifecycle has >= 4 stages', () => {
    expect(INFLUENCERS_LIFECYCLE.length).toBeGreaterThanOrEqual(4)
  })

  it('document contains lifecycle section', () => {
    const doc = readContract()
    expect(doc).toContain('Lifecycle')
    expect(doc).toContain('ingest upstream')
    expect(doc).toContain('normalize')
    expect(doc).toContain('aggregate')
    expect(doc).toContain('analyze')
  })
})

// ═════════════════════════════════════════════════════════════════════
// C₅ — Outputs
// ═════════════════════════════════════════════════════════════════════

describe('C₅ — Outputs are defined', () => {
  it('Métricas has >= 3 outputs', () => {
    expect(METRICAS_OUTPUTS.length).toBeGreaterThanOrEqual(3)
  })

  it('Performance has >= 3 outputs', () => {
    expect(PERFORMANCE_OUTPUTS.length).toBeGreaterThanOrEqual(3)
  })

  it('Influencers Ops has >= 5 outputs', () => {
    expect(INFLUENCERS_OUTPUTS.length).toBeGreaterThanOrEqual(5)
  })

  it('document contains outputs section', () => {
    const doc = readContract()
    expect(doc).toContain('Outputs oficiais')
    expect(doc).toContain('Dashboard de métricas')
    expect(doc).toContain('Dashboard de performance')
    expect(doc).toContain('Lista de influenciadores')
  })
})

// ═════════════════════════════════════════════════════════════════════
// C₆ — Route map
// ═════════════════════════════════════════════════════════════════════

describe('C₆ — Route map exists', () => {
  it('Métricas routes registered', () => {
    expect(METRICAS_ROUTES.length).toBeGreaterThanOrEqual(2)
  })

  it('Influencers routes registered', () => {
    expect(INFLUENCERS_ROUTES.length).toBeGreaterThanOrEqual(8)
  })

  it('all registered routes exist on disk', () => {
    const allRoutes = [...METRICAS_ROUTES, ...INFLUENCERS_ROUTES]
    for (const route of allRoutes) {
      const fullPath = resolve(ROOT, route)
      expect(existsSync(fullPath), `Route missing: ${route}`).toBe(true)
    }
  })

  it('document contains route map', () => {
    const doc = readContract()
    expect(doc).toContain('Mapa de rotas')
    expect(doc).toContain('app/api/performance/metrics/route.ts')
    expect(doc).toContain('app/api/influencers/route.ts')
  })
})

// ═════════════════════════════════════════════════════════════════════
// C₇ — Page map
// ═════════════════════════════════════════════════════════════════════

describe('C₇ — Page map exists', () => {
  it('Métricas pages registered', () => {
    expect(METRICAS_PAGES.length).toBeGreaterThanOrEqual(2)
  })

  it('Performance pages registered', () => {
    expect(PERFORMANCE_PAGES.length).toBeGreaterThanOrEqual(3)
  })

  it('Influencers pages registered', () => {
    expect(INFLUENCERS_PAGES.length).toBeGreaterThanOrEqual(3)
  })

  it('all registered pages exist on disk', () => {
    const allPages = [...METRICAS_PAGES, ...PERFORMANCE_PAGES, ...INFLUENCERS_PAGES]
    for (const page of allPages) {
      const fullPath = resolve(ROOT, page)
      expect(existsSync(fullPath), `Page missing: ${page}`).toBe(true)
    }
  })

  it('document contains page map', () => {
    const doc = readContract()
    expect(doc).toContain('Mapa de páginas')
    expect(doc).toContain('MetricsClient.tsx')
    expect(doc).toContain('PerformanceDashboardClient.tsx')
    expect(doc).toContain('InfluencersTab.tsx')
  })
})

// ═════════════════════════════════════════════════════════════════════
// C₈ — Refactoring map
// ═════════════════════════════════════════════════════════════════════

describe('C₈ — Refactoring map exists', () => {
  it('document contains refactoring section', () => {
    const doc = readContract()
    expect(doc).toContain('Mapa de refatoração')
    expect(doc).toContain('lib/performance/')
    expect(doc).toContain('lib/influencers/')
    expect(doc).toContain('Monolitismo')
    expect(doc).toContain('cobertura de testes')
  })
})

// ═════════════════════════════════════════════════════════════════════
// C₉ — Contracts in lib/ exist
// ═════════════════════════════════════════════════════════════════════

describe('C₉ — Contract files in lib/', () => {
  it('lib/performance/contracts.ts exists', () => {
    expect(existsSync(resolve(ROOT, 'lib', 'performance', 'contracts.ts'))).toBe(true)
  })

  it('lib/influencers/contracts.ts exists', () => {
    expect(existsSync(resolve(ROOT, 'lib', 'influencers', 'contracts.ts'))).toBe(true)
  })
})

// ═════════════════════════════════════════════════════════════════════
// C₁₀ — Boundary enforcement
// ═════════════════════════════════════════════════════════════════════

describe('C₁₀ — Boundaries are explicit', () => {
  it('out of scope domains are listed', () => {
    expect(OUT_OF_SCOPE).toContain('social_listening')
    expect(OUT_OF_SCOPE).toContain('creator_intelligence')
    expect(OUT_OF_SCOPE).toContain('pipeline_kanban')
    expect(OUT_OF_SCOPE).toContain('integrations')
    expect(OUT_OF_SCOPE).toContain('marketplaces')
    expect(OUT_OF_SCOPE).toContain('observer')
  })

  it('document contains boundary section', () => {
    const doc = readContract()
    expect(doc).toContain('Fronteiras formais')
    expect(doc).toContain('NÃO pertence ao Bloco 3')
    expect(doc).toContain('Social Listening')
    expect(doc).toContain('Creator Intelligence')
    expect(doc).toContain('Pipeline')
  })
})

// ═════════════════════════════════════════════════════════════════════
// Structural — Status enums coherence
// ═════════════════════════════════════════════════════════════════════

describe('Structural — Influencer status enums', () => {
  it('influencer statuses are defined', () => {
    expect(INFLUENCER_STATUSES.length).toBeGreaterThanOrEqual(2)
  })

  it('renewal statuses are defined', () => {
    expect(RENEWAL_STATUSES.length).toBeGreaterThanOrEqual(3)
  })

  it('sequence statuses are defined', () => {
    expect(SEQUENCE_STATUSES.length).toBeGreaterThanOrEqual(3)
  })
})
