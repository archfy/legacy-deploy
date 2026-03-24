import { describe, it, expect } from 'vitest'
import { execSync } from 'child_process'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf-8')

function grepFiles(pattern: string, path: string): string[] {
  try {
    return execSync(`grep -rln "${pattern}" --include="*.ts" ${path}`, { cwd: ROOT, encoding: 'utf-8', timeout: 10000 }).trim().split('\n').filter(Boolean)
  } catch { return [] }
}

describe('Input validation coverage — Zod schemas via parseBody', () => {
  it('parseBody is used in 30+ route files', () => {
    const files = grepFiles('parseBody', 'app/api/')
    expect(files.length).toBeGreaterThanOrEqual(30)
  })

  it('critical Bloco 3 routes use parseBody', () => {
    const critical = [
      'app/api/performance/metrics/route.ts',
      'app/api/performance/goals/route.ts',
      'app/api/metricas/relatorio/route.ts',
      'app/api/influencers/create-coupon/route.ts',
      'app/api/influencers/sequences/route.ts',
      'app/api/influencers/renewals/route.ts',
    ]
    for (const r of critical) {
      expect(read(r)).toContain('parseBody')
    }
  })

  it('all sync routes use parseBody', () => {
    const syncs = [
      'app/api/integrations/ga4/sync/route.ts',
      'app/api/integrations/google-ads/sync/route.ts',
      'app/api/integrations/meta/sync/route.ts',
      'app/api/integrations/shopify/sync/route.ts',
      'app/api/integrations/yampi/sync/route.ts',
      'app/api/integrations/mercadolivre/sync/route.ts',
      'app/api/integrations/mercadolivre/backfill-fees/route.ts',
      'app/api/integrations/mercadolivre/claims-sync/route.ts',
      'app/api/integrations/mercadolivre/finance-sync/route.ts',
      'app/api/integrations/mercadolivre/inventory-sync/route.ts',
      'app/api/integrations/mercadolivre/items-sync/route.ts',
    ]
    for (const r of syncs) {
      expect(read(r)).toContain('parseBody')
    }
  })

  it('integration select routes use parseBody', () => {
    const selects = [
      'app/api/integrations/ga4/select-property/route.ts',
      'app/api/integrations/google-ads/accounts/route.ts',
      'app/api/integrations/meta/accounts/route.ts',
    ]
    for (const r of selects) {
      expect(read(r)).toContain('parseBody')
    }
  })

  it('api-schemas.ts has schemas for all domains', () => {
    const src = read('lib/api-schemas.ts')
    expect(src).toContain('performanceMetrics')
    expect(src).toContain('performanceGoals')
    expect(src).toContain('reportGenerate')
    expect(src).toContain('createCoupon')
    expect(src).toContain('syncRequest')
    expect(src).toContain('socialConfig')
    expect(src).toContain('watchlistCreate')
    expect(src).toContain('alertRule')
    expect(src).toContain('cardMove')
  })

  it('multi-handler routes use .catch(() => null) or parseBody safety', () => {
    const multiHandler = [
      'app/api/social/scan/route.ts',
      'app/api/social/watchlists/route.ts',
      'app/api/creators/route.ts',
      'app/api/pipeline/cards/route.ts',
    ]
    for (const r of multiHandler) {
      const src = read(r)
      expect(src.includes('.catch(() => null)') || src.includes('parseBody')).toBe(true)
    }
  })
})
