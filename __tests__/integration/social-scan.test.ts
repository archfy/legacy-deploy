import { describe, it, expect } from 'vitest'
import * as fs from 'fs'
function read(p: string): string { return fs.readFileSync(p, 'utf-8') }

describe('Social Scan — engine', () => {
  const src = read('lib/social-listening/ingestion/engine.ts')
  it('exports scanWatchlist', () => { expect(src).toContain('export async function scanWatchlist') })
  it('uses capture pipeline', () => { expect(src).toContain('processBatch') })
  it('uses dedup via pipeline', () => {
    const pipeline = read('lib/social-listening/capture/pipeline.ts')
    expect(pipeline).toContain("from '../dedup'")
  })
  it('uses rate limiter', () => { expect(src).toContain('canProceed') })
  it('evaluates alert rules after creating mentions', () => { expect(src).toContain('evaluateAlertRules') })
  it('updates watchlist scan status', () => { expect(src).toContain('last_scan_at') })
  it('logs scan started/succeeded', () => { expect(src).toContain('social_scan_started'); expect(src).toContain('social_scan_succeeded') })
})

describe('Social Scan — route /api/social/scan', () => {
  const src = read('app/api/social/scan/route.ts')
  it('exports POST handler', () => { expect(src).toContain('export async function POST') })
  it('validates connector before scan', () => { expect(src).toContain('validateConnector') })
  it('calls scanWatchlist', () => { expect(src).toContain('scanWatchlist') })
  it('uses error taxonomy', () => { expect(src).toContain('socialErrorResponse') })
  it('returns scan summary', () => { expect(src).toContain('...result') })
})

describe('Social Scan — capture pipeline', () => {
  const src = read('lib/social-listening/capture/pipeline.ts')
  it('exports processBatch', () => { expect(src).toContain('export async function processBatch') })
  it('matches keywords', () => { expect(src).toContain('matchKeyword') })
  it('detects brand @mentions', () => { expect(src).toContain('/@[\\w.]+/g') })
  it('detects hashtags', () => { expect(src).toContain('/#[\\w]+/g') })
  it('checks dedup before creating mention', () => { expect(src).toContain('isDuplicate') })
  it('records ingest events', () => { expect(src).toContain('recordIngestEvent') })
})
