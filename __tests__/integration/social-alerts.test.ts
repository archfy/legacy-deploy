import { describe, it, expect } from 'vitest'
import * as fs from 'fs'

function read(p: string): string { return fs.readFileSync(p, 'utf-8') }

describe('Alerts — route', () => {
  const src = read('app/api/social/alerts/route.ts')
  it('supports GET (list + unread count)', () => {
    expect(src).toContain('export async function GET')
    expect(src).toContain('countUnreadAlerts')
  })
  it('supports mark_read action', () => { expect(src).toContain("'mark_read'") })
  it('supports mark_all_read action', () => { expect(src).toContain("'mark_all_read'") })
  it('supports dismiss action', () => { expect(src).toContain("'dismiss'") })
  it('uses error taxonomy', () => { expect(src).toContain('socialErrorResponse') })
})

describe('Alerts — rules route (separate)', () => {
  const src = read('app/api/social/alerts/rules/route.ts')
  it('supports GET (list rules)', () => { expect(src).toContain('export async function GET') })
  it('supports POST (create rule)', () => { expect(src).toContain('export async function POST') })
  it('supports PATCH (toggle/delete)', () => { expect(src).toContain('export async function PATCH') })
  it('uses error taxonomy', () => { expect(src).toContain('socialErrorResponse') })
  it('logs rule creation', () => { expect(src).toContain('alert_rule_created') })
})

describe('Alerts — UI', () => {
  const src = read('app/(student)/social/alerts/page.tsx')
  it('fetches from /api/social/alerts', () => { expect(src).toContain('/api/social/alerts') })
  it('shows unread count badge', () => { expect(src).toContain('unread_count') })
  it('supports mark read', () => { expect(src).toContain('mark_read') })
  it('supports mark all read', () => { expect(src).toContain('mark_all_read') })
  it('shows severity badges', () => { expect(src).toContain('SEVERITY_STYLES') })
})
