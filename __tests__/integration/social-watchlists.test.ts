import { describe, it, expect } from 'vitest'
import * as fs from 'fs'

function read(p: string): string { return fs.readFileSync(p, 'utf-8') }

describe('Watchlists — service layer', () => {
  const src = read('lib/social-listening/watchlists.ts')
  it('exports listWatchlists', () => { expect(src).toContain('export async function listWatchlists') })
  it('exports createWatchlist', () => { expect(src).toContain('export async function createWatchlist') })
  it('exports getWatchlist', () => { expect(src).toContain('export async function getWatchlist') })
  it('exports archiveWatchlist', () => { expect(src).toContain('export async function archiveWatchlist') })
  it('exports updateWatchlist', () => { expect(src).toContain('export async function updateWatchlist') })
  it('uses observability', () => { expect(src).toContain('logSocial') })
  it('uses db helpers', () => { expect(src).toContain("from './db'") })
})

describe('Watchlist Items — service layer', () => {
  const src = read('lib/social-listening/watchlist-items.ts')
  it('exports keyword CRUD', () => {
    expect(src).toContain('export async function addKeyword')
    expect(src).toContain('export async function removeKeyword')
    expect(src).toContain('export async function listKeywords')
  })
  it('exports creator CRUD', () => {
    expect(src).toContain('export async function addWatchCreator')
    expect(src).toContain('export async function removeWatchCreator')
    expect(src).toContain('export async function listWatchCreators')
  })
})

describe('Watchlists — routes', () => {
  it('main route supports GET + POST + PATCH', () => {
    const src = read('app/api/social/watchlists/route.ts')
    expect(src).toContain('export async function GET')
    expect(src).toContain('export async function POST')
    expect(src).toContain('export async function PATCH')
  })

  it('[id] route supports GET + PATCH + DELETE', () => {
    const src = read('app/api/social/watchlists/[id]/route.ts')
    expect(src).toContain('export async function GET')
    expect(src).toContain('export async function PATCH')
    expect(src).toContain('export async function DELETE')
  })

  it('[id]/keywords route supports GET + POST + DELETE', () => {
    const src = read('app/api/social/watchlists/[id]/keywords/route.ts')
    expect(src).toContain('export async function GET')
    expect(src).toContain('export async function POST')
    expect(src).toContain('export async function DELETE')
  })

  it('[id]/creators route supports GET + POST + DELETE', () => {
    const src = read('app/api/social/watchlists/[id]/creators/route.ts')
    expect(src).toContain('export async function GET')
    expect(src).toContain('export async function POST')
    expect(src).toContain('export async function DELETE')
  })

  it('all routes use error taxonomy', () => {
    for (const route of [
      'app/api/social/watchlists/route.ts',
      'app/api/social/watchlists/[id]/route.ts',
      'app/api/social/watchlists/[id]/keywords/route.ts',
      'app/api/social/watchlists/[id]/creators/route.ts',
    ]) {
      const src = read(route)
      expect(src).toContain('socialErrorResponse')
    }
  })
})

describe('Watchlists — UI', () => {
  const src = read('app/(student)/social/watchlists/page.tsx')
  it('fetches from /api/social/watchlists', () => { expect(src).toContain('/api/social/watchlists') })
  it('shows keyword and creator counts', () => {
    expect(src).toContain('keyword_count')
    expect(src).toContain('creator_count')
  })
  it('supports creating new watchlist', () => { expect(src).toContain('Criar') })
})
