// ═══════════════════════════════════════════════════════════════════════
// __tests__/helpers/mock-supabase.ts
// ═══════════════════════════════════════════════════════════════════════
// Creates a mock Supabase client that captures all DB operations.
// Used by integration tests to verify what routes write to the DB.
// ═══════════════════════════════════════════════════════════════════════

import { vi } from 'vitest'

export type CapturedOp = {
  table: string
  method: 'upsert' | 'insert' | 'update' | 'delete' | 'select'
  data?: unknown
  filters: { column: string; op: string; value: unknown }[]
}

export function createMockSupabase() {
  const ops: CapturedOp[] = []
  const selectResults = new Map<string, unknown[]>()

  function setSelectResult(table: string, rows: unknown[]) {
    selectResults.set(table, rows)
  }

  function buildChain(table: string, method: CapturedOp['method'], data?: unknown) {
    const op: CapturedOp = { table, method, data, filters: [] }
    ops.push(op)

    // Lazy resolution — captures selectResults at await-time, not at chain-creation time
    const lazyPromise = {
      then: (resolve: (v: unknown) => void, reject?: (e: unknown) => void) => {
        Promise.resolve({ data: selectResults.get(table) ?? [], error: null }).then(resolve, reject)
      },
    }

    const chain: Record<string, unknown> = {
      eq: vi.fn((col: string, val: unknown) => { op.filters.push({ column: col, op: 'eq', value: val }); return chain }),
      in: vi.fn((col: string, val: unknown) => { op.filters.push({ column: col, op: 'in', value: val }); return chain }),
      gte: vi.fn((col: string, val: unknown) => { op.filters.push({ column: col, op: 'gte', value: val }); return chain }),
      lte: vi.fn((col: string, val: unknown) => { op.filters.push({ column: col, op: 'lte', value: val }); return chain }),
      lt: vi.fn((col: string, val: unknown) => { op.filters.push({ column: col, op: 'lt', value: val }); return chain }),
      select: vi.fn(() => chain),
      single: vi.fn(() => {
        const rows = selectResults.get(table) ?? []
        return Promise.resolve({ data: rows[0] ?? null, error: null })
      }),
      order: vi.fn(() => chain),
      then: (resolve: (v: unknown) => void, reject?: (e: unknown) => void) => {
        lazyPromise.then(resolve, reject)
      },
    }

    return chain
  }

  const client = {
    from: vi.fn((table: string) => ({
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      upsert: vi.fn((data: unknown, _opts?: unknown) => buildChain(table, 'upsert', data)),
      insert: vi.fn((data: unknown) => buildChain(table, 'insert', data)),
      update: vi.fn((data: unknown) => buildChain(table, 'update', data)),
      delete: vi.fn(() => buildChain(table, 'delete')),
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      select: vi.fn((_cols?: string) => buildChain(table, 'select')),
    })),
    rpc: vi.fn(),
  }

  return {
    client,
    ops,
    setSelectResult,
    getOps: (table?: string, method?: string) =>
      ops.filter((o) =>
        (!table || o.table === table) && (!method || o.method === method),
      ),
    getLastOp: (table: string, method: string) => {
      const matching = ops.filter((o) => o.table === table && o.method === method)
      return matching[matching.length - 1] ?? null
    },
    reset: () => { ops.length = 0; selectResults.clear() },
  }
}
