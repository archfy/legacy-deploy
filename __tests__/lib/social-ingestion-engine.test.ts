import { describe, it, expect } from 'vitest'
import * as fs from 'fs'
import { matchKeyword, extractContext, normalizePostToMention } from '@/lib/social-listening/capture/normalizers'

function read(p: string): string { return fs.readFileSync(p, 'utf-8') }

describe('Normalizers — matchKeyword', () => {
  it('contains match (default)', () => {
    expect(matchKeyword('amei o produto da marca', 'marca', 'contains')).toBe(true)
    expect(matchKeyword('amei o produto', 'marca', 'contains')).toBe(false)
  })

  it('exact match', () => {
    expect(matchKeyword('a marca é boa', 'marca', 'exact')).toBe(true)
    expect(matchKeyword('amarca é boa', 'marca', 'exact')).toBe(false)
  })

  it('regex match', () => {
    expect(matchKeyword('produto marca2024', 'marca\\d+', 'regex')).toBe(true)
    expect(matchKeyword('produto marca', 'marca\\d+', 'regex')).toBe(false)
  })

  it('invalid regex falls back to false', () => {
    expect(matchKeyword('test', '[invalid', 'regex')).toBe(false)
  })
})

describe('Normalizers — extractContext', () => {
  it('extracts context around matched term', () => {
    const text = 'Lorem ipsum dolor sit amet, a marca é incrível e eu recomendo demais para todos'
    const ctx = extractContext(text, 'marca', 120)
    expect(ctx).toContain('marca')
    expect(ctx.length).toBeLessThanOrEqual(120)
  })

  it('returns start of text if term not found', () => {
    expect(extractContext('Hello world', 'notfound', 50)).toBe('Hello world')
  })

  it('handles empty text', () => {
    expect(extractContext('', 'test', 100)).toBe('')
  })
})

describe('Normalizers — normalizePostToMention', () => {
  it('produces canonical mention from raw post', () => {
    const post = { id: 'p1', platform: 'instagram', caption: 'amei o produto', timestamp: '2025-01-01T00:00:00Z', username: 'user1' }
    const m = normalizePostToMention(post, 'ws1', 'wl1', 'keyword', 'produto')
    expect(m.workspace_id).toBe('ws1')
    expect(m.watchlist_id).toBe('wl1')
    expect(m.platform).toBe('instagram')
    expect(m.external_post_id).toBe('p1')
    expect(m.mention_type).toBe('keyword')
    expect(m.matched_term).toBe('produto')
    expect(m.sentiment).toBe('positive') // 'amei' triggers positive
  })
})

describe('Ingestion Engine — structure', () => {
  const src = read('lib/social-listening/ingestion/engine.ts')
  it('delegates alert evaluation to alert-evaluator', () => { expect(src).toContain("from '../alert-evaluator'") })
  it('uses centralized db functions', () => {
    expect(src).toContain("from '../db'")
    expect(src).toContain('upsertMention')
    expect(src).toContain('fetchWatchlistForScan')
    expect(src).not.toContain('type BroadClient')
  })
  it('persists mentions via upsertMention', () => { expect(src).toContain('upsertMention') })
})

describe('Alert Evaluator — structure', () => {
  const src = read('lib/social-listening/alert-evaluator.ts')
  it('evaluates negative_sentiment rule', () => { expect(src).toContain("'negative_sentiment'") })
  it('evaluates mention_spike rule', () => { expect(src).toContain("'mention_spike'") })
  it('uses centralized db functions', () => {
    expect(src).toContain("from './db'")
    expect(src).toContain('fetchActiveAlertRules')
    expect(src).toContain('countMentionsSince')
  })
})
