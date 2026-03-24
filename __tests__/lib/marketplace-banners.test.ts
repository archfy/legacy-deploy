// ═══════════════════════════════════════════════════════════════════════
// DataQualityBanner + AggregateHealthBanner — structural unit tests
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import * as fs from 'fs'

function read(path: string): string {
  return fs.readFileSync(path, 'utf-8')
}

describe('DataQualityBanner', () => {
  const src = read('app/(student)/marketplaces/DataQualityBanner.tsx')

  it('exports default component', () => {
    expect(src).toContain('export default function DataQualityBanner')
  })

  it('handles all 4 health states', () => {
    expect(src).toContain('fresh:')
    expect(src).toContain('stale:')
    expect(src).toContain('empty:')
    expect(src).toContain('error:')
  })

  it('returns null for fresh health (no banner)', () => {
    expect(src).toContain("health === 'fresh'")
    expect(src).toContain('return null')
  })

  it('offers sync action for stale/empty/error', () => {
    expect(src).toContain('onSync')
    expect(src).toContain('Atualizar agora')
    expect(src).toContain('Sincronizar')
    expect(src).toContain('Tentar novamente')
  })

  it('shows contextual subdomain name in message', () => {
    expect(src).toContain('subdomain')
    expect(src).toMatch(/Os dados de \$\{sub\}/)
  })

  it('disables button when syncing', () => {
    expect(src).toContain('disabled={syncing}')
    expect(src).toContain("'Sincronizando...'")
  })

  it('uses typed DataHealth prop', () => {
    expect(src).toContain("import type { DataHealth }")
  })
})

describe('AggregateHealthBanner', () => {
  const src = read('app/(student)/marketplaces/AggregateHealthBanner.tsx')

  it('exports default component', () => {
    expect(src).toContain('export default function AggregateHealthBanner')
  })

  it('handles severity-based priority: critical > error > stale > empty', () => {
    // Critical check comes first
    const criticalIdx = src.indexOf('criticalCount > 0')
    const errorIdx = src.indexOf('errorCount > 0')
    const staleIdx = src.indexOf('staleCount > 0')
    const emptyIdx = src.indexOf('emptyCount > 0')

    expect(criticalIdx).toBeLessThan(errorIdx)
    expect(errorIdx).toBeLessThan(staleIdx)
    expect(staleIdx).toBeLessThan(emptyIdx)
  })

  it('returns null for all-fresh health', () => {
    expect(src).toContain('return null')
  })

  it('returns null for empty health array', () => {
    expect(src).toContain('health.length === 0')
  })

  it('uses severity field (not just status)', () => {
    expect(src).toContain("h.severity === 'critical'")
  })

  it('partial empty (not all) shows empty banner', () => {
    expect(src).toContain('emptyCount < health.length')
  })
})

describe('Banner usage — wired in correct places', () => {
  it('MlVendasView uses DataQualityBanner', () => {
    const src = read('app/(student)/marketplaces/MlVendasView.tsx')
    expect(src).toContain("from './DataQualityBanner'")
    expect(src).toContain('<DataQualityBanner')
  })

  it('MlEstoqueView uses DataQualityBanner', () => {
    const src = read('app/(student)/marketplaces/MlEstoqueView.tsx')
    expect(src).toContain("from './DataQualityBanner'")
    expect(src).toContain('<DataQualityBanner')
  })

  it('MarketplaceConsolidated uses AggregateHealthBanner (not inline)', () => {
    const src = read('components/dashboard/MarketplaceConsolidated.tsx')
    expect(src).toContain('AggregateHealthBanner')
    expect(src).toContain('<AggregateHealthBanner')
    // No inline banner HTML
    const bannerDivs = (src.match(/bg-red-500\/10 border border-red-500\/30 rounded-lg/g) || []).length
    expect(bannerDivs).toBe(0)
  })
})
