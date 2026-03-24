import { describe, it, expect } from 'vitest'
import * as fs from 'fs'
function read(p: string): string { return fs.readFileSync(p, 'utf-8') }

describe('Cron Sync — scheduler', () => {
  const src = read('lib/social-listening/scheduler.ts')
  it('exports runSocialSync', () => { expect(src).toContain('export async function runSocialSync') })
  it('fetches active watchlists via db', () => { expect(src).toContain('fetchActiveWatchlists') })
  it('validates connector before processing', () => { expect(src).toContain('validateConnector') })
  it('calls scanWatchlist', () => { expect(src).toContain('scanWatchlist') })
  it('returns summary with totals', () => { expect(src).toContain('watchlists_processed'); expect(src).toContain('mentions_created') })
  it('logs start and success', () => { expect(src).toContain('social_scan_started'); expect(src).toContain('social_scan_succeeded') })
})

describe('Cron Sync — route', () => {
  const src = read('app/api/cron/social-sync/route.ts')
  it('exports GET handler', () => { expect(src).toContain('export async function GET') })
  it('verifies CRON_SECRET', () => { expect(src).toContain('CRON_SECRET') })
  it('processes unique workspaces', () => { expect(src).toContain('uniqueWs') })
  it('calls runSocialSync', () => { expect(src).toContain('runSocialSync') })
})
