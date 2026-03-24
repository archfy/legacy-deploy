import { describe, it, expect } from 'vitest'
import {
  resolvePermissions,
  hasPermission,
  DEFAULT_PERMISSIONS,
  ROUTE_PERMISSION_MAP,
} from '@/lib/permissions'

describe('resolvePermissions', () => {
  it('returns owner defaults for owner role', () => {
    const perms = resolvePermissions('owner', null)
    expect(perms.dashboard).toBe(true)
    expect(perms.team).toBe(true)
    expect(perms.integracoes).toBe(true)
    expect(perms.business_plan.roas_cac_planner).toBe(true)
  })

  it('returns mentee defaults (restricted) for mentee role', () => {
    const perms = resolvePermissions('mentee', null)
    expect(perms.dashboard).toBe(true)
    expect(perms.academy).toBe(true)
    expect(perms.team).toBe(false)
    expect(perms.integracoes).toBe(false)
    expect(perms.business_plan.roas_cac_planner).toBe(false)
    expect(perms.midia_analytics.meta_ads).toBe(false)
  })

  it('falls back to mentee for unknown role', () => {
    const perms = resolvePermissions('unknown_role', null)
    expect(perms.team).toBe(false)
    expect(perms.integracoes).toBe(false)
  })

  it('applies custom overrides on top of defaults', () => {
    const perms = resolvePermissions('mentee', {
      team: true,
      business_plan: { roas_cac_planner: true },
    })
    expect(perms.team).toBe(true)
    expect(perms.business_plan.roas_cac_planner).toBe(true)
    // Non-overridden fields keep mentee defaults
    expect(perms.integracoes).toBe(false)
    expect(perms.business_plan.midia_plan).toBe(false)
  })

  it('does not inject keys that are not in the base permissions', () => {
    const perms = resolvePermissions('owner', {
      nonexistent_key: true,
    })
    expect((perms as Record<string, unknown>).nonexistent_key).toBeUndefined()
  })

  it('handles empty overrides object', () => {
    const perms = resolvePermissions('collaborator', {})
    expect(perms).toEqual(DEFAULT_PERMISSIONS.collaborator)
  })
})

describe('hasPermission', () => {
  const ownerPerms = resolvePermissions('owner', null)
  const menteePerms = resolvePermissions('mentee', null)

  it('resolves top-level boolean paths', () => {
    expect(hasPermission(ownerPerms, 'dashboard')).toBe(true)
    expect(hasPermission(ownerPerms, 'team')).toBe(true)
    expect(hasPermission(menteePerms, 'team')).toBe(false)
  })

  it('resolves nested dot-path permissions', () => {
    expect(hasPermission(ownerPerms, 'business_plan.roas_cac_planner')).toBe(true)
    expect(hasPermission(menteePerms, 'business_plan.roas_cac_planner')).toBe(false)
    expect(hasPermission(ownerPerms, 'midia_analytics.influencers')).toBe(true)
  })

  it('returns false for non-existent paths', () => {
    expect(hasPermission(ownerPerms, 'nonexistent')).toBe(false)
    expect(hasPermission(ownerPerms, 'business_plan.nonexistent')).toBe(false)
    expect(hasPermission(ownerPerms, 'a.b.c.d')).toBe(false)
  })

  it('returns false for null/undefined perms', () => {
    expect(hasPermission(null, 'dashboard')).toBe(false)
    expect(hasPermission(undefined, 'dashboard')).toBe(false)
  })
})

describe('ROUTE_PERMISSION_MAP', () => {
  it('maps all expected routes', () => {
    expect(ROUTE_PERMISSION_MAP['/dashboard']).toBe('dashboard')
    expect(ROUTE_PERMISSION_MAP['/admin']).toBeUndefined()
    expect(ROUTE_PERMISSION_MAP['/performance']).toBe('midia_analytics.performance')
    expect(ROUTE_PERMISSION_MAP['/ferramentas/calculadora-cenarios']).toBe('business_plan.roas_cac_planner')
  })

  it('all mapped permission keys resolve to valid paths', () => {
    const ownerPerms = resolvePermissions('owner', null)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    for (const [route, permKey] of Object.entries(ROUTE_PERMISSION_MAP)) {
      const result = hasPermission(ownerPerms, permKey)
      expect(result).toBe(true) // owner should have all mapped permissions
    }
  })
})
