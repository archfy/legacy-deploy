/* eslint-disable @typescript-eslint/no-unused-vars */
// ═══════════════════════════════════════════════════════════════════════
// Stateful Mock DB — simulates real Supabase persistence
//
// Handles chains like: .from('t').upsert({...}).select().single()
// by immediately persisting on upsert and returning persisted data
// on subsequent .select()/.single() in the same chain.
// ═══════════════════════════════════════════════════════════════════════

import { vi } from 'vitest'

type Row = Record<string, unknown>

export function createStatefulDb() {
  const tables: Record<string, Row[]> = {}

  function getTable(name: string): Row[] {
    if (!tables[name]) tables[name] = []
    return tables[name]
  }

  function seed(table: string, rows: Row[]) {
    tables[table] = [...rows]
  }

  function matchFilters(row: Row, filters: { col: string; op: string; val: unknown }[]): boolean {
    for (const f of filters) {
      const v = row[f.col]
      if (f.op === 'eq' && v !== f.val) return false
      if (f.op === 'gte' && typeof v === 'string' && typeof f.val === 'string' && v < f.val) return false
      if (f.op === 'lte' && typeof v === 'string' && typeof f.val === 'string' && v > f.val) return false
      if (f.op === 'in' && Array.isArray(f.val) && !f.val.includes(v)) return false
    }
    return true
  }

  // onConflict columns tracked per-upsert for correct dedup
  let currentConflictCols: string[] = []

  function doUpsert(table: string, payload: Row, conflictCols?: string[]): Row {
    const tbl = getTable(table)
    const cols = conflictCols ?? currentConflictCols

    // If explicit conflict columns, match by those
    if (cols.length > 0) {
      const idx = tbl.findIndex(r => cols.every(col => r[col] !== undefined && r[col] === payload[col]))
      if (idx >= 0) {
        tbl[idx] = { ...tbl[idx], ...payload }
        return tbl[idx]
      }
    } else {
      // Fallback: match by common unique key combinations
      const idx = tbl.findIndex(r =>
        (r.workspace_id === payload.workspace_id && r.marketplace === payload.marketplace && r.date === payload.date) ||
        (r.workspace_id === payload.workspace_id && r.month === payload.month && !payload.date) ||
        (r.workspace_id === payload.workspace_id && r.platform === payload.platform && r.media_id === payload.media_id) ||
        (r.workspace_id === payload.workspace_id && r.platform === payload.platform && r.event_key === payload.event_key) ||
        (r.workspace_id === payload.workspace_id && r.source_id === payload.source_id) ||
        (r.id && r.id === payload.id)
      )
      if (idx >= 0) {
        tbl[idx] = { ...tbl[idx], ...payload }
        return tbl[idx]
      }
    }

    const newRow = { id: `id-${Date.now()}-${Math.random().toString(36).slice(2)}`, ...payload }
    tbl.push(newRow)
    return newRow
  }

  function buildChain(table: string, method: string, payload?: unknown) {
    const filters: { col: string; op: string; val: unknown }[] = []
    let upsertedRow: Row | null = null

    // If upsert, persist immediately
    if (method === 'upsert' && payload) {
      upsertedRow = doUpsert(table, payload as Row)
    }

    const chain: Record<string, unknown> = {
      eq: vi.fn((col: string, val: unknown) => { filters.push({ col, op: 'eq', val }); return chain }),
      gte: vi.fn((col: string, val: unknown) => { filters.push({ col, op: 'gte', val }); return chain }),
      lte: vi.fn((col: string, val: unknown) => { filters.push({ col, op: 'lte', val }); return chain }),
      in: vi.fn((col: string, val: unknown) => { filters.push({ col, op: 'in', val }); return chain }),
      order: vi.fn(() => chain),
      limit: vi.fn(() => chain),
      select: vi.fn(() => chain), // continuation of upsert chain
      single: vi.fn(() => {
        if (upsertedRow) return Promise.resolve({ data: upsertedRow, error: null })
        const rows = getTable(table).filter(r => matchFilters(r, filters))
        return Promise.resolve({ data: rows[0] ?? null, error: null })
      }),
      then: undefined as unknown,
    }

    chain.then = (res: (v: unknown) => void, rej?: (e: unknown) => void) => {
      if (method === 'update' && payload) {
        const tbl = getTable(table)
        for (const r of tbl) {
          if (matchFilters(r, filters)) Object.assign(r, payload as Row)
        }
        Promise.resolve({ data: null, error: null }).then(res, rej)
      } else if (upsertedRow) {
        Promise.resolve({ data: upsertedRow, error: null }).then(res, rej)
      } else {
        const rows = getTable(table).filter(r => matchFilters(r, filters))
        Promise.resolve({ data: rows, error: null }).then(res, rej)
      }
    }

    return chain
  }

  const client = {
    from: vi.fn((table: string) => ({
      select: vi.fn((_cols?: string) => buildChain(table, 'select')),
      upsert: vi.fn((data: unknown, opts?: { onConflict?: string }) => {
        if (opts?.onConflict) currentConflictCols = opts.onConflict.split(',').map(s => s.trim())
        else currentConflictCols = []
        return buildChain(table, 'upsert', data)
      }),
      update: vi.fn((data: unknown) => buildChain(table, 'update', data)),
      insert: vi.fn((data: unknown) => { doUpsert(table, data as Row); return buildChain(table, 'insert', data) }),
      delete: vi.fn(() => buildChain(table, 'delete')),
    })),
    rpc: vi.fn(),
  }

  return { client, seed, getTable, tables, dump: (t: string) => JSON.parse(JSON.stringify(getTable(t))), reset: () => { for (const k of Object.keys(tables)) delete tables[k] } }
}
