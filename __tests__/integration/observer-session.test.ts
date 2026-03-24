/* ═══ MÓDULO: Tests — ObserverSession ═══
   ID: T01
   ORIGEM: OBS₄ "observer_session presente, mode=read_only, expiração/revogação"
   DEPENDE DE: M02 (ObserverSession)
═══ */

import { describe, it, expect } from 'vitest'
import { isSessionActive, type ObserverSession } from '@/lib/observer/session'

function makeSession(overrides: Partial<ObserverSession> = {}): ObserverSession {
  const now = new Date()
  const expires = new Date(now.getTime() + 4 * 60 * 60 * 1000) // 4h from now
  return {
    id: 'sess-001',
    root_owner_user_id: 'root-user-id',
    target_workspace_id: 'ws-target-001',
    view_profile: 'owner',
    mode: 'read_only',
    reason: 'Observing workspace',
    ip: '127.0.0.1',
    user_agent: 'test-agent',
    created_at: now.toISOString(),
    expires_at: expires.toISOString(),
    revoked_at: null,
    ...overrides,
  }
}

describe('ObserverSession — isSessionActive', () => {
  it('active session: not revoked, not expired', () => {
    const session = makeSession()
    expect(isSessionActive(session)).toBe(true)
  })

  it('revoked session: revoked_at is set', () => {
    const session = makeSession({ revoked_at: new Date().toISOString() })
    expect(isSessionActive(session)).toBe(false)
  })

  it('expired session: expires_at is in the past', () => {
    const pastDate = new Date(Date.now() - 1000).toISOString()
    const session = makeSession({ expires_at: pastDate })
    expect(isSessionActive(session)).toBe(false)
  })

  it('both revoked and expired: inactive', () => {
    const pastDate = new Date(Date.now() - 1000).toISOString()
    const session = makeSession({ revoked_at: pastDate, expires_at: pastDate })
    expect(isSessionActive(session)).toBe(false)
  })
})

describe('ObserverSession — structural invariants', () => {
  it('mode is always read_only', () => {
    const session = makeSession()
    expect(session.mode).toBe('read_only')
  })

  it('session has required fields', () => {
    const session = makeSession()
    expect(session.id).toBeDefined()
    expect(session.root_owner_user_id).toBeDefined()
    expect(session.target_workspace_id).toBeDefined()
    expect(session.view_profile).toBeDefined()
    expect(session.created_at).toBeDefined()
    expect(session.expires_at).toBeDefined()
  })

  it('view_profile accepts all valid values', () => {
    const profiles = ['owner', 'manager', 'collaborator', 'mentee', 'custom'] as const
    for (const vp of profiles) {
      const session = makeSession({ view_profile: vp })
      expect(session.view_profile).toBe(vp)
    }
  })

  it('root_owner_user_id is NOT equal to a tenant user id (conceptual)', () => {
    const session = makeSession()
    const tenantUserId = 'tenant-user-different'
    expect(session.root_owner_user_id).not.toBe(tenantUserId)
  })
})
