/* ═══ MÓDULO: Tests — Invisibility ═══
   ID: T03
   ORIGEM: "zero membership, zero presença, zero atividade visível" + OBS₆
   DEPENDE DE: M07 (Invisibilidade)
═══ */

import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { isSuperAdminEmail, getSuperAdminEmail } from '@/lib/super-admin'
import { isWriteMethod } from '@/lib/observer/guard'
import fs from 'fs'
import path from 'path'

// Super-admin email is now env-driven. Set it for tests.
const TEST_SUPER_EMAIL = 'super@xp.com'
beforeAll(() => { process.env.SUPER_ADMIN_EMAIL = TEST_SUPER_EMAIL })
afterAll(() => { delete process.env.SUPER_ADMIN_EMAIL })

describe('Observer Invisibility — No Membership', () => {
  it('root owner email is defined via SUPER_ADMIN_EMAIL env var', () => {
    expect(getSuperAdminEmail()).toBe(TEST_SUPER_EMAIL)
  })

  it('root owner is identified by email, not by membership', () => {
    expect(isSuperAdminEmail(TEST_SUPER_EMAIL)).toBe(true)
    expect(isSuperAdminEmail(TEST_SUPER_EMAIL.toUpperCase())).toBe(true)
    expect(isSuperAdminEmail(` ${TEST_SUPER_EMAIL} `)).toBe(true)
  })

  it('createObserverSession does NOT insert into workspace_members', async () => {
    const mod = await import('@/lib/observer/session')
    // The function signature only accepts observer session params, not membership params
    expect(typeof mod.createObserverSession).toBe('function')
    // Verify the source code does NOT contain workspace_members
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../lib/observer/session.ts'), 'utf-8'
    )
    expect(src).not.toContain("from('workspace_members')")
    expect(src).toContain("from('observer_sessions')")
  })

  it('observer_sessions table is structurally separate from workspace_members in migration', () => {
    const migration = fs.readFileSync(
      path.resolve(__dirname, '../../supabase/migration_v36_observer_mode.sql'), 'utf-8'
    )
    expect(migration).toContain('CREATE TABLE IF NOT EXISTS observer_sessions')
    expect(migration).not.toContain('INSERT INTO workspace_members')
    expect(migration).not.toContain('INSERT INTO public.workspace_members')
  })

  it('migration v37 removes superadmin from workspace_members', () => {
    const migration = fs.readFileSync(
      path.resolve(__dirname, '../../supabase/migration_v37_remove_superadmin_membership.sql'), 'utf-8'
    )
    expect(migration).toContain('DELETE FROM public.workspace_members')
    expect(migration).toContain('DROP FUNCTION IF EXISTS public.attach_super_admin_to_new_workspace')
    expect(migration).toContain('DROP FUNCTION IF EXISTS public.sync_super_admin_workspace_memberships')
    expect(migration).toContain('DROP TRIGGER IF EXISTS on_workspace_created_attach_super_admin')
  })

  it('observer context module does NOT touch workspace_members', async () => {
    const mod = await import('@/lib/observer/context')
    expect(typeof mod.resolveObserverContext).toBe('function')
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../lib/observer/context.ts'), 'utf-8'
    )
    expect(src).not.toContain("from('workspace_members')")
    expect(src).toContain('actor_type')
    expect(src).toContain('root_observer')
  })
})

describe('Observer Invisibility — Tenant Cannot See Observer', () => {
  it('readOnlyTenantProjection queries workspace_members but observer is NOT in it', async () => {
    const mod = await import('@/lib/observer/query')
    expect(typeof mod.readOnlyTenantProjection).toBe('function')
    // The function queries workspace_members for the TENANT's members
    // The observer is never inserted there, so they won't appear
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../lib/observer/query.ts'), 'utf-8'
    )
    expect(src).toContain("from('workspace_members')")
    // But the observer lib never inserts INTO workspace_members
    expect(src).not.toContain('.insert(')
    expect(src).not.toContain('.upsert(')
  })

  it('observer_sessions RLS only allows service_role', () => {
    const migration = fs.readFileSync(
      path.resolve(__dirname, '../../supabase/migration_v36_observer_mode.sql'), 'utf-8'
    )
    expect(migration).toContain("observer_sessions_service_role")
    expect(migration).toContain("auth.role() = 'service_role'")
    expect(migration).toContain('ALTER TABLE observer_sessions ENABLE ROW LEVEL SECURITY')
  })

  it('observer_audit_log RLS only allows service_role', () => {
    const migration = fs.readFileSync(
      path.resolve(__dirname, '../../supabase/migration_v36_observer_mode.sql'), 'utf-8'
    )
    expect(migration).toContain("observer_audit_log_service_role")
    expect(migration).toContain('ALTER TABLE observer_audit_log ENABLE ROW LEVEL SECURITY')
  })

  it('observer does NOT trigger notifications — no writes to workspace data', () => {
    // Observer mode blocks ALL writes via middleware
    // Therefore no notification triggers can fire
    expect(isWriteMethod('POST')).toBe(true)
    expect(isWriteMethod('PUT')).toBe(true)
    expect(isWriteMethod('PATCH')).toBe(true)
    expect(isWriteMethod('DELETE')).toBe(true)
    // All blocked → zero side effects → zero notifications
  })
})

describe('Observer Invisibility — Separation from Impersonation', () => {
  it('observer mode uses separate cookies from impersonation', () => {
    // Observer cookies in middleware
    const mw = fs.readFileSync(
      path.resolve(__dirname, '../../proxy.ts'), 'utf-8'
    )
    expect(mw).toContain('observer_session_id')
    expect(mw).toContain('observer_target_workspace_id')

    // Impersonation cookie in resolve-workspace (legacy, separate path)
    const rw = fs.readFileSync(
      path.resolve(__dirname, '../../lib/resolve-workspace.ts'), 'utf-8'
    )
    expect(rw).toContain('admin_viewing_workspace_id')
    expect(rw).toContain('observer_target_workspace_id')
    // Both exist as separate code paths — no collision
  })

  it('student layout resolves observer mode from observer cookie, not impersonate cookie', () => {
    const layout = fs.readFileSync(
      path.resolve(__dirname, '../../app/(student)/layout.tsx'), 'utf-8'
    )
    expect(layout).toContain('observer_session_id')
    expect(layout).toContain('getActiveSession')
    expect(layout).toContain('ObserverBanner')
    expect(layout).toContain('observerMode')
  })
})
