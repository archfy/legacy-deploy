import { describe, it, expect } from 'vitest'
import * as fs from 'fs'

function read(p: string): string { return fs.readFileSync(p, 'utf-8') }

describe('Mentions — route', () => {
  const src = read('app/api/social/mentions/route.ts')
  it('supports GET with filters', () => {
    expect(src).toContain('export async function GET')
    expect(src).toContain('mention_type')
    expect(src).toContain('sentiment')
  })
  it('uses error taxonomy', () => { expect(src).toContain('socialErrorResponse') })
  it('uses observability with duration', () => { expect(src).toContain('duration_ms') })
  it('returns pagination info', () => { expect(src).toContain('has_next') })
})

describe('Mentions — stats route', () => {
  const src = read('app/api/social/mentions/stats/route.ts')
  it('supports GET', () => { expect(src).toContain('export async function GET') })
  it('supports period parameter', () => { expect(src).toContain("period") })
  it('returns aggregated stats', () => { expect(src).toContain('fetchMentionStats') })
})

describe('Mentions — UI', () => {
  const src = read('app/(student)/social/mentions/page.tsx')
  it('uses PostCard component', () => { expect(src).toContain("from '@/components/social/PostCard'") })
  it('uses MentionsFilters', () => { expect(src).toContain("from '@/components/social/MentionsFilters'") })
  it('uses PostDetailModal', () => { expect(src).toContain("from '@/components/social/PostDetailModal'") })
  it('supports type filter', () => { expect(src).toContain('typeFilter') })
  it('supports sentiment filter', () => { expect(src).toContain('sentimentFilter') })
  it('shows total count', () => { expect(src).toContain('total') })
})
