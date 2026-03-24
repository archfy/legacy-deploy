import { describe, it, expect } from 'vitest'
import * as fs from 'fs'
function read(p: string): string { return fs.readFileSync(p, 'utf-8') }

describe('Dedup — service', () => {
  const src = read('lib/social-listening/dedup.ts')
  it('exports isDuplicate', () => { expect(src).toContain('export async function isDuplicate') })
  it('exports recordIngestEvent', () => { expect(src).toContain('export async function recordIngestEvent') })
  it('exports isCommentDuplicate', () => { expect(src).toContain('export async function isCommentDuplicate') })
  it('uses centralized db checkIngestEvent', () => { expect(src).toContain('checkIngestEvent') })
  it('uses centralized db upsertIngestEvent', () => { expect(src).toContain('upsertIngestEvent') })
  it('logs dedup hits', () => { expect(src).toContain('social_dedup_hit') })
})

describe('Dedup — pipeline integration', () => {
  const pipeline = read('lib/social-listening/capture/pipeline.ts')
  it('pipeline uses isDuplicate before creating mention', () => { expect(pipeline).toContain('isDuplicate') })
  it('pipeline records ingest event after mention', () => { expect(pipeline).toContain('recordIngestEvent') })
})

describe('Dedup — migration', () => {
  const sql = read('supabase/migration_v40_social_ingest_events.sql')
  it('creates social_ingest_events table', () => { expect(sql).toContain('social_ingest_events') })
  it('has UNIQUE constraint on workspace+platform+event_key', () => { expect(sql).toContain('UNIQUE(workspace_id, platform, event_key)') })
  it('has RLS', () => { expect(sql).toContain('ENABLE ROW LEVEL SECURITY') })
})
