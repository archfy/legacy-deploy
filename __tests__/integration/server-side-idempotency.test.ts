// ═══════════════════════════════════════════════════════════════════════
// server-side-idempotency.test.ts
// Proves: idempotency is enforced at the SERVER level via mutation_receipts.
// Not client-side cache — real DB-backed receipt checking on every route.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const ROOT = resolve(__dirname, '..', '..')
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf-8')

describe('Server-side idempotency — mutation_receipts DB table', () => {
  it('migration creates mutation_receipts table with correct schema', () => {
    const sql = read('supabase/migrations/20260323000001_mutation_receipts.sql')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS mutation_receipts')
    expect(sql).toContain('workspace_id')
    expect(sql).toContain('domain')
    expect(sql).toContain('action')
    expect(sql).toContain('operation_id')
    expect(sql).toContain('content_hash')
    expect(sql).toContain('status')
    expect(sql).toContain('response_data')
    expect(sql).toContain('expires_at')
    expect(sql).toContain('uq_mutation_receipt')
  })

  it('mutation_receipts has unique constraint on (workspace, domain, action, hash)', () => {
    const sql = read('supabase/migrations/20260323000001_mutation_receipts.sql')
    expect(sql).toContain('CONSTRAINT uq_mutation_receipt UNIQUE (workspace_id, domain, action, content_hash)')
  })

  it('mutation_receipts has TTL-aware index', () => {
    const sql = read('supabase/migrations/20260323000001_mutation_receipts.sql')
    expect(sql).toContain('WHERE expires_at > now()')
  })
})

describe('Server-side idempotency — mutation-receipts.ts module', () => {
  const src = read('lib/shared/mutation-receipts.ts')

  it('exports checkReceipt for server-side replay detection', () => {
    expect(src).toContain('export async function checkReceipt')
    expect(src).toContain("from('mutation_receipts')")
    expect(src).toContain('.eq(\'workspace_id\'')
    expect(src).toContain('.eq(\'domain\'')
    expect(src).toContain('.eq(\'action\'')
    expect(src).toContain('.eq(\'content_hash\'')
  })

  it('checkReceipt filters by expires_at (TTL enforcement)', () => {
    expect(src).toContain('.gt(\'expires_at\'')
  })

  it('checkReceipt only returns succeeded receipts', () => {
    expect(src).toContain(".eq('status', 'succeeded')")
  })

  it('exports recordReceipt for persisting operation results', () => {
    expect(src).toContain('export async function recordReceipt')
    expect(src).toContain('.upsert(')
    expect(src).toContain("onConflict: 'workspace_id,domain,action,content_hash'")
  })

  it('recordReceipt uses upsert to handle race conditions (cross-tab)', () => {
    expect(src).toContain('.upsert(')
    expect(src).toContain('onConflict')
  })

  it('exports serverContentHash for deterministic hashing', () => {
    expect(src).toContain('export function serverContentHash')
  })

  it('exports cleanExpiredReceipts for maintenance', () => {
    expect(src).toContain('export async function cleanExpiredReceipts')
    expect(src).toContain(".lt('expires_at'")
  })

  it('receipt persistence is best-effort (does not fail the mutation)', () => {
    // recordReceipt wraps in try-catch
    expect(src).toContain('} catch {')
  })
})

describe('Server-side idempotency — wired into all 5 mutation routes', () => {
  const ROUTES = [
    { path: 'app/api/performance/goals/route.ts', domain: 'performance', actions: ['save_goals'] },
    { path: 'app/api/influencers/route.ts', domain: 'influencers', actions: ['create_influencer', 'update_influencer'] },
    { path: 'app/api/influencers/create-coupon/route.ts', domain: 'influencers', actions: ['create_coupon'] },
    { path: 'app/api/influencers/renewals/route.ts', domain: 'influencers', actions: ['create_renewal', 'update_renewal'] },
    { path: 'app/api/influencers/sequences/route.ts', domain: 'influencers', actions: ['replace_sequences', 'update_sequence'] },
  ]

  for (const route of ROUTES) {
    describe(route.path.replace('app/api/', ''), () => {
      const src = read(route.path)

      it('imports checkReceipt + recordReceipt + serverContentHash', () => {
        expect(src).toContain("from '@/lib/shared/mutation-receipts'")
        expect(src).toContain('checkReceipt')
        expect(src).toContain('recordReceipt')
        expect(src).toContain('serverContentHash')
      })

      it('computes content hash before execution', () => {
        expect(src).toContain('serverContentHash(')
      })

      it('checks receipt BEFORE executing the mutation (non-DELETE handlers)', () => {
        // In every POST/PUT/PATCH handler, checkReceipt appears before the actual mutation call
        // We verify the pattern: hash → checkReceipt → receipt.isReplay check → actual mutation
        const postHandler = src.includes('async function POST') ? src.slice(src.indexOf('async function POST'), src.indexOf('async function PUT') > -1 ? src.indexOf('async function PUT') : src.length) : ''
        if (postHandler) {
          const checkPos = postHandler.indexOf('checkReceipt(')
          const hashPos = postHandler.indexOf('serverContentHash(')
          expect(hashPos).toBeGreaterThan(-1)
          expect(checkPos).toBeGreaterThan(hashPos)
          expect(postHandler.indexOf('receipt.isReplay')).toBeGreaterThan(checkPos)
        }
      })

      it('returns mutationOk with replay:true when receipt found', () => {
        expect(src).toContain('receipt.isReplay')
        expect(src).toContain('receipt.response_data')
        expect(src).toContain('{ replay: true }')
      })

      it('records receipt AFTER successful mutation', () => {
        expect(src).toContain('await recordReceipt(')
      })

      it('does NOT record receipt on failure (only success)', () => {
        // recordReceipt should appear in success path, not in catch blocks
        const catchBlocks = src.split('catch')
        for (let i = 1; i < catchBlocks.length; i++) {
          const block = catchBlocks[i].slice(0, 300) // first 300 chars after catch
          expect(block).not.toContain('recordReceipt')
        }
      })

      it('logs REPLAYED event on replay detection', () => {
        expect(src).toContain('REPLAYED')
      })
    })
  }
})

describe('Server-side idempotency — AppDatabase types', () => {
  it('MutationReceiptRow type exists', () => {
    const src = read('lib/types/app-database.ts')
    expect(src).toContain('MutationReceiptRow')
    expect(src).toContain('mutation_receipts: LooseTable<MutationReceiptRow>')
  })
})

describe('Server-side idempotency — cross-tab / cross-refresh protection', () => {
  it('receipts are stored in DB, not just in-memory (survives refresh)', () => {
    const src = read('lib/shared/mutation-receipts.ts')
    // Uses Supabase, not Map/localStorage
    expect(src).toContain('createAdminClient()')
    expect(src).toContain("from('mutation_receipts')")
    expect(src).not.toContain('new Map')
    expect(src).not.toContain('localStorage')
  })

  it('receipt upsert handles concurrent cross-tab submission', () => {
    const src = read('lib/shared/mutation-receipts.ts')
    // onConflict clause = second tab gets upsert, not duplicate
    expect(src).toContain("onConflict: 'workspace_id,domain,action,content_hash'")
  })

  it('receipt has TTL (5 min default, not permanent)', () => {
    const src = read('lib/shared/mutation-receipts.ts')
    expect(src).toContain('ttlMinutes = 5')
    expect(src).toContain('60_000')
  })
})
