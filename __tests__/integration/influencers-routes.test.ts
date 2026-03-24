import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf-8')

describe('Influencer routes — hardened (errors + permissions + timing)', () => {
  const routes = [
    { path: 'app/api/influencers/performance/route.ts', perm: 'midia_analytics.influencers', errors: ['INF_AUTH_001', 'INF_AUTH_002', 'INF_DATA_001'] },
    { path: 'app/api/influencers/orders/route.ts', perm: 'midia_analytics.influencers', errors: ['INF_AUTH_001', 'INF_AUTH_002', 'INF_INPUT_003'] },
    { path: 'app/api/influencers/preview/route.ts', perm: 'midia_analytics.influencers', errors: ['INF_AUTH_001', 'INF_AUTH_002'] },
    { path: 'app/api/influencers/create-coupon/route.ts', perm: 'midia_analytics.influencers', errors: ['INF_AUTH_001', 'INF_AUTH_002', 'INF_AUTH_003', 'INF_DATA_003'] },
    { path: 'app/api/influencers/ga4-attribution/route.ts', perm: 'midia_analytics.influencers', errors: ['INF_AUTH_001', 'INF_AUTH_002', 'INF_DATA_006'] },
    { path: 'app/api/influencers/renewals/route.ts', perm: 'midia_analytics.influencers', errors: ['INF_AUTH_001', 'INF_AUTH_002', 'INF_AUTH_003'] },
    { path: 'app/api/influencers/sequences/route.ts', perm: 'midia_analytics.influencers', errors: ['INF_AUTH_001', 'INF_AUTH_002', 'INF_AUTH_003'] },
  ]

  for (const r of routes) {
    describe(r.path.split('/').slice(-2).join('/'), () => {
      const src = read(r.path)

      it('uses checkPermission', () => {
        expect(src).toContain(`checkPermission(auth, '${r.perm}')`)
      })

      it('uses withTiming', () => {
        expect(src).toContain('withTiming')
      })

      it('uses infErrorResponse', () => {
        expect(src).toContain('infErrorResponse')
      })

      it('imports typed error codes', () => {
        for (const code of r.errors) {
          expect(src).toContain(code)
        }
      })
    })
  }

  it('mutation routes (create-coupon, renewals, sequences) use canWrite', () => {
    for (const path of ['app/api/influencers/create-coupon/route.ts', 'app/api/influencers/renewals/route.ts', 'app/api/influencers/sequences/route.ts']) {
      expect(read(path)).toContain('canWrite')
    }
  })
})
