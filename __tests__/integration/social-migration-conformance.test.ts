import { describe, it, expect } from 'vitest'
import * as fs from 'fs'
function read(p: string): string { return fs.readFileSync(p, 'utf-8') }

describe('Social Migration v39 — conformance', () => {
  const sql = read('supabase/migrations/20260320000000_migration_v39_social_listening_full.sql')

  it('canonical and source are identical', () => {
    const source = read('supabase/migration_v39_social_listening_full.sql')
    expect(sql).toBe(source)
  })

  const tables = ['social_watchlists', 'social_watch_keywords', 'social_watch_creators', 'social_comments', 'social_alert_rules', 'social_alerts']

  it.each(tables)('creates table %s', (table) => { expect(sql).toContain(`CREATE TABLE IF NOT EXISTS ${table}`) })

  it('enriches social_mentions with new columns', () => {
    for (const col of ['sentiment', 'matched_term', 'source_type', 'external_post_id', 'raw_payload', 'engagement_count']) {
      expect(sql).toContain(col)
    }
  })

  it('has RLS on all new tables', () => {
    const rlsCount = (sql.match(/ENABLE ROW LEVEL SECURITY/g) || []).length
    expect(rlsCount).toBeGreaterThanOrEqual(6)
  })

  it('has service_role policies', () => {
    const count = (sql.match(/service_role_all/g) || []).length
    expect(count).toBeGreaterThanOrEqual(6)
  })

  it('UNIQUE constraints match onConflict usage', () => {
    expect(sql).toContain('UNIQUE(workspace_id, name)') // watchlists
    expect(sql).toContain('UNIQUE(watchlist_id, handle)') // watch_creators
    expect(sql).toContain('UNIQUE(workspace_id, source_id)') // comments
  })

  it('watchlists has CHECK on status', () => {
    expect(sql).toContain("status IN ('active', 'paused', 'archived')")
  })

  it('alert_rules has CHECK on rule_type', () => {
    expect(sql).toContain("'mention_spike', 'negative_sentiment', 'competitor_mention', 'creator_volume'")
  })
})

describe('Social Migration v40 — conformance', () => {
  const sql = read('supabase/migrations/20260320000001_migration_v40_social_ingest_events.sql')

  it('creates social_ingest_events table', () => {
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS social_ingest_events')
  })

  it('UNIQUE matches dedup onConflict', () => {
    expect(sql).toContain('UNIQUE(workspace_id, platform, event_key)')
  })

  it('adds scan tracking columns to watchlists', () => {
    for (const col of ['last_scan_at', 'last_scan_status', 'last_scan_mentions_count', 'scan_cursor']) {
      expect(sql).toContain(col)
    }
  })

  it('has RLS', () => { expect(sql).toContain('ENABLE ROW LEVEL SECURITY') })
})
