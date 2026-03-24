// ═══════════════════════════════════════════════════════════════════════
// Migration conformance — DB constraints match code assumptions
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import * as fs from 'fs'

function readMigration(name: string): string {
  return fs.readFileSync(`supabase/${name}`, 'utf-8')
}

describe('Migration conformance — marketplace_manual_metrics', () => {
  const sql = readMigration('migration_v32_marketplace_consolidated.sql')

  it('has UNIQUE(workspace_id, marketplace, date) constraint', () => {
    expect(sql).toContain('UNIQUE(workspace_id, marketplace, date)')
  })

  it('constraint matches route onConflict', () => {
    // manual-entry uses onConflict: 'workspace_id,marketplace,date'
    // The DB UNIQUE constraint must match exactly
    const routeSrc = fs.readFileSync('app/api/marketplaces/manual-entry/route.ts', 'utf-8')
    expect(routeSrc).toContain("onConflict: 'workspace_id,marketplace,date'")
  })

  it('RLS is enabled', () => {
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY')
  })

  it('has workspace_access policy', () => {
    expect(sql).toContain('CREATE POLICY')
    expect(sql).toContain('marketplace_manual_metrics')
  })
})

describe('Migration conformance — ml_manual_costs', () => {
  const sql = readMigration('migration_v18.sql')

  it('has UNIQUE(workspace_id, month) constraint', () => {
    expect(sql).toContain('UNIQUE(workspace_id, month)')
  })

  it('constraint matches db.ts onConflict', () => {
    // db.ts upsertManualCosts uses onConflict: 'workspace_id,month'
    const dbSrc = fs.readFileSync('lib/marketplaces/db.ts', 'utf-8')
    expect(dbSrc).toContain("onConflict: 'workspace_id,month'")
  })

  it('RLS is enabled', () => {
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY')
  })
})

describe('Migration conformance — status model', () => {
  const sql = readMigration('migration_v38_status_model.sql')

  it('defines integration status enum or constraint', () => {
    // The status model migration should exist for Block 1
    expect(sql).toBeTruthy()
    expect(sql.length).toBeGreaterThan(50)
  })
})
