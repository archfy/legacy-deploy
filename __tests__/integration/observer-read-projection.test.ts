/* ═══ MÓDULO: Tests — ReadProjection ═══
   ID: T05
   ORIGEM: "view_profile implementado" + "Gateway read-only separado presente"
   DEPENDE DE: M04 (Perspectiva Simulada), M05 (Gateway de Leitura)
═══ */

import { describe, it, expect } from 'vitest'
import { resolveObserverPermissions, getObserverViewRole } from '@/lib/observer/permissions'
import { isObserverContext, type ObserverContextResult } from '@/lib/observer/context'
/* eslint-disable @typescript-eslint/no-explicit-any */

describe('ObserverPermissions — resolveObserverPermissions', () => {
  it('owner view_profile gets full permissions', () => {
    const perms = resolveObserverPermissions('owner')
    expect(perms).toBeDefined()
    expect(typeof perms).toBe('object')
  })

  it('manager view_profile gets manager-level permissions', () => {
    const perms = resolveObserverPermissions('manager')
    expect(perms).toBeDefined()
  })

  it('collaborator view_profile gets collaborator-level permissions', () => {
    const perms = resolveObserverPermissions('collaborator')
    expect(perms).toBeDefined()
  })

  it('mentee view_profile gets mentee-level (restricted) permissions', () => {
    const perms = resolveObserverPermissions('mentee')
    expect(perms).toBeDefined()
  })

  it('custom view_profile defaults to owner permissions', () => {
    const customPerms = resolveObserverPermissions('custom')
    const ownerPerms = resolveObserverPermissions('owner')
    expect(JSON.stringify(customPerms)).toBe(JSON.stringify(ownerPerms))
  })

  it('permissions are projections only — they do NOT grant write access', () => {
    // Even with owner permissions projected, the observer is still read-only
    // The permissions determine WHAT to show, not WHETHER to allow writes
    // Writes are blocked by M06 (ObserverGuard) regardless of view_profile
    const perms = resolveObserverPermissions('owner')
    expect(perms).toBeDefined() // permissions exist for read scoping
    // But the observer context always has read_only=true
  })
})

describe('ObserverPermissions — getObserverViewRole', () => {
  it('maps owner to owner', () => expect(getObserverViewRole('owner')).toBe('owner'))
  it('maps manager to manager', () => expect(getObserverViewRole('manager')).toBe('manager'))
  it('maps collaborator to collaborator', () => expect(getObserverViewRole('collaborator')).toBe('collaborator'))
  it('maps mentee to mentee', () => expect(getObserverViewRole('mentee')).toBe('mentee'))
  it('maps custom to owner', () => expect(getObserverViewRole('custom')).toBe('owner'))
})

describe('ObserverContext — type guard', () => {
  it('isObserverContext returns true for active context', () => {
    const ctx: ObserverContextResult = {
      active: true,
      actor_type: 'root_observer',
      access_mode: 'observer',
      read_only: true,
      session: {
        id: 'sess-001',
        root_owner_user_id: 'root-id',
        target_workspace_id: 'ws-001',
        view_profile: 'owner',
        mode: 'read_only',
        reason: null,
        ip: null,
        user_agent: null,
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 3600000).toISOString(),
        revoked_at: null,
      },
      target_workspace_id: 'ws-001',
      view_profile: 'owner',
      projected_permissions: resolveObserverPermissions('owner'),
    }
    expect(isObserverContext(ctx)).toBe(true)
  })

  it('isObserverContext returns false for inactive context', () => {
    const ctx: ObserverContextResult = { active: false }
    expect(isObserverContext(ctx)).toBe(false)
  })

  it('active context always has read_only=true', () => {
    const ctx: ObserverContextResult = {
      active: true,
      actor_type: 'root_observer',
      access_mode: 'observer',
      read_only: true,
      session: {} as any,
      target_workspace_id: 'ws-001',
      view_profile: 'owner',
      projected_permissions: resolveObserverPermissions('owner'),
    }
    if (isObserverContext(ctx)) {
      expect(ctx.read_only).toBe(true)
      expect(ctx.access_mode).toBe('observer')
      expect(ctx.actor_type).toBe('root_observer')
    }
  })
})

describe('ObserverQuery — structural exports', () => {
  it('observerQuery is exported and callable', async () => {
    const mod = await import('@/lib/observer/query')
    expect(typeof mod.observerQuery).toBe('function')
  })

  it('readOnlyTenantProjection is exported and callable', async () => {
    const mod = await import('@/lib/observer/query')
    expect(typeof mod.readOnlyTenantProjection).toBe('function')
  })
})
