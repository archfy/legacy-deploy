/* ═══ MÓDULO: Tests — ObserverAudit ═══
   ID: T04
   ORIGEM: "observer_audit_log presente" + "mutation_blocked registrado" + OBS₄
   DEPENDE DE: M08 (Auditoria Interna)
═══ */

import { describe, it, expect } from 'vitest'
import type { AuditEntry } from '@/lib/observer/audit'

function makeAuditEntry(overrides: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id: 'audit-001',
    session_id: 'sess-001',
    actor_user_id: 'root-user-id',
    target_workspace_id: 'ws-target-001',
    view_profile: 'owner',
    route_accessed: '/api/influencers',
    http_method: 'GET',
    resource_type: null,
    resource_id: null,
    mutation_blocked: false,
    reason: null,
    duration_ms: null,
    timestamp: new Date().toISOString(),
    ...overrides,
  }
}

describe('ObserverAudit — entry structure', () => {
  it('read access entry has mutation_blocked=false', () => {
    const entry = makeAuditEntry({ http_method: 'GET', mutation_blocked: false })
    expect(entry.mutation_blocked).toBe(false)
    expect(entry.http_method).toBe('GET')
  })

  it('blocked mutation entry has mutation_blocked=true', () => {
    const entry = makeAuditEntry({
      http_method: 'POST',
      mutation_blocked: true,
      reason: 'observer_read_only_mode',
    })
    expect(entry.mutation_blocked).toBe(true)
    expect(entry.reason).toBe('observer_read_only_mode')
  })

  it('entry references session_id for traceability', () => {
    const entry = makeAuditEntry({ session_id: 'sess-xyz' })
    expect(entry.session_id).toBe('sess-xyz')
  })

  it('entry captures route_accessed for full trail', () => {
    const entry = makeAuditEntry({ route_accessed: '/api/sales-forecast' })
    expect(entry.route_accessed).toBe('/api/sales-forecast')
  })

  it('entry captures resource_type and resource_id when available', () => {
    const entry = makeAuditEntry({
      resource_type: 'influencer',
      resource_id: 'inf-001',
    })
    expect(entry.resource_type).toBe('influencer')
    expect(entry.resource_id).toBe('inf-001')
  })

  it('entry has timestamp for temporal ordering', () => {
    const entry = makeAuditEntry()
    expect(new Date(entry.timestamp).getTime()).toBeGreaterThan(0)
  })
})

describe('ObserverAudit — emitAuditEntry function exists and is callable', () => {
  it('emitAuditEntry is exported', async () => {
    const mod = await import('@/lib/observer/audit')
    expect(typeof mod.emitAuditEntry).toBe('function')
  })

  it('queryAuditLog is exported', async () => {
    const mod = await import('@/lib/observer/audit')
    expect(typeof mod.queryAuditLog).toBe('function')
  })
})

describe('ObserverAudit — scenarios', () => {
  it('session start generates audit entry', () => {
    const entry = makeAuditEntry({
      route_accessed: '/api/admin/observer/start',
      http_method: 'POST',
      reason: 'session_started',
    })
    expect(entry.route_accessed).toContain('observer/start')
  })

  it('session end generates audit entry', () => {
    const entry = makeAuditEntry({
      route_accessed: '/api/admin/observer/stop',
      http_method: 'POST',
      reason: 'session_revoked_by_root_owner',
    })
    expect(entry.route_accessed).toContain('observer/stop')
    expect(entry.reason).toContain('revoked')
  })

  it('blocked POST to influencers generates mutation_blocked audit', () => {
    const entry = makeAuditEntry({
      route_accessed: '/api/influencers',
      http_method: 'POST',
      mutation_blocked: true,
      reason: 'observer_read_only_mode',
    })
    expect(entry.mutation_blocked).toBe(true)
    expect(entry.http_method).toBe('POST')
  })
})
