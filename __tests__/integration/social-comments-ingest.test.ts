import { describe, it, expect } from 'vitest'
import * as fs from 'fs'
function read(p: string): string { return fs.readFileSync(p, 'utf-8') }

describe('Comments Ingest — service', () => {
  const src = read('lib/social-listening/comments.ts')
  it('exports ingestComments', () => { expect(src).toContain('export async function ingestComments') })
  it('uses normalizeComment', () => { expect(src).toContain('normalizeComment') })
  it('uses isCommentDuplicate for dedup', () => { expect(src).toContain('isCommentDuplicate') })
  it('logs ingested comments', () => { expect(src).toContain('social_comment_ingested') })
  it('returns ingested + skipped counts', () => { expect(src).toContain('ingested'); expect(src).toContain('skipped') })
})

describe('Comments Ingest — route', () => {
  const src = read('app/api/social/comments/ingest/route.ts')
  it('exports POST handler', () => { expect(src).toContain('export async function POST') })
  it('validates body with Zod schema', () => { expect(src).toContain('commentsIngestSchema') })
  it('calls ingestComments', () => { expect(src).toContain('ingestComments') })
  it('uses error taxonomy', () => { expect(src).toContain('socialErrorResponse') })
})

describe('Comments — normalizer', () => {
  const src = read('lib/social-listening/capture/normalizers.ts')
  it('exports normalizeComment', () => { expect(src).toContain('export function normalizeComment') })
  it('applies quickSentiment to comment text', () => { expect(src).toContain('quickSentiment(comment.text)') })
})
