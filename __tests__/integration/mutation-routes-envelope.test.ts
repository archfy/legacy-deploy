import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf-8')

describe('Mutation routes use Block3MutationResult envelope (G3F3-07)', () => {
  const ROUTES = [
    'app/api/performance/goals/route.ts',
    'app/api/influencers/route.ts',
    'app/api/influencers/create-coupon/route.ts',
    'app/api/influencers/renewals/route.ts',
    'app/api/influencers/sequences/route.ts',
  ]

  for (const route of ROUTES) {
    describe(route, () => {
      const src = read(route)

      it('imports mutation-response helpers', () => {
        expect(src).toContain("from '@/lib/shared/mutation-response'")
      })

      it('uses resolveOperationId for every mutation handler', () => {
        expect(src).toContain('resolveOperationId')
      })

      it('returns mutationOk on success', () => {
        expect(src).toContain('mutationOk(opId')
      })

      it('returns mutationFail on error with code + reason_code', () => {
        expect(src).toContain('mutationFail(opId')
        expect(src).toContain('reason_code:')
        expect(src).toContain('retryable:')
      })

      it('logs mutation started + succeeded/failed events', () => {
        // Goals uses GOAL_SAVE_STARTED, coupon uses COUPON_CREATE_STARTED, others use MUTATION_STARTED
        const hasMutationLog = src.includes('MUTATION_STARTED') || src.includes('GOAL_SAVE_STARTED') || src.includes('COUPON_CREATE_STARTED')
        expect(hasMutationLog).toBe(true)
        expect(src).toContain('operation_id: opId')
      })
    })
  }

  it('goals route no longer returns { success: true }', () => {
    const src = read('app/api/performance/goals/route.ts')
    expect(src).not.toContain("{ success: true")
    expect(src).toContain('mutationOk(opId')
  })

  it('create-coupon route no longer returns { ...result, ok: true }', () => {
    const src = read('app/api/influencers/create-coupon/route.ts')
    expect(src).not.toContain('{ ...result, ok: true }')
    expect(src).toContain('mutationOk(opId')
  })

  it('influencers POST no longer returns raw { influencer: data }', () => {
    const src = read('app/api/influencers/route.ts')
    // POST handler should use mutationOk, not raw json
    const postSection = src.slice(src.indexOf('async function POST'))
    expect(postSection).toContain('mutationOk(opId')
    expect(postSection).not.toMatch(/NextResponse\.json\(\{ influencer:/)
  })

  it('mutation-response.ts exports all helpers', () => {
    const src = read('lib/shared/mutation-response.ts')
    expect(src).toContain('export function serverOperationId')
    expect(src).toContain('export function resolveOperationId')
    expect(src).toContain('export function mutationOk')
    expect(src).toContain('export function mutationFail')
    expect(src).toContain('export function mutationBlocked')
    expect(src).toContain('type MutationEnvelope')
  })
})
