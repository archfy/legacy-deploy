import { describe, it, expect } from 'vitest'
import { checkPermission, canWrite, canReadSensitive, type AuthSuccess } from '@/lib/api-auth'
import { resolvePermissions } from '@/lib/permissions'

// Mock AuthSuccess for testing permission helpers
/* eslint-disable @typescript-eslint/no-explicit-any */

function mockAuth(role: string, isAdmin = false): AuthSuccess {
  return {
    user: { id: 'user-123', email: 'test@test.com' } as any,
    workspaceId: 'ws-456',
    role,
    permissions: resolvePermissions(role, null),
    isAdmin,
  }
}

describe('checkPermission', () => {
  it('admin bypasses all permission checks', () => {
    const auth = mockAuth('mentee', true)
    expect(checkPermission(auth, 'midia_analytics.influencers')).toBe(true)
    expect(checkPermission(auth, 'business_plan.sales_forecast')).toBe(true)
    expect(checkPermission(auth, 'integracoes')).toBe(true)
    expect(checkPermission(auth, 'team')).toBe(true)
  })

  it('owner has all permissions', () => {
    const auth = mockAuth('owner')
    expect(checkPermission(auth, 'midia_analytics.influencers')).toBe(true)
    expect(checkPermission(auth, 'business_plan.sales_forecast')).toBe(true)
    expect(checkPermission(auth, 'integracoes')).toBe(true)
    expect(checkPermission(auth, 'team')).toBe(true)
    expect(checkPermission(auth, 'marketplaces')).toBe(true)
  })

  it('mentee is blocked from sensitive areas', () => {
    const auth = mockAuth('mentee')
    expect(checkPermission(auth, 'midia_analytics.influencers')).toBe(false)
    expect(checkPermission(auth, 'business_plan.sales_forecast')).toBe(false)
    expect(checkPermission(auth, 'integracoes')).toBe(false)
    expect(checkPermission(auth, 'team')).toBe(false)
    expect(checkPermission(auth, 'marketplaces')).toBe(false)
  })

  it('mentee can access dashboard and academy', () => {
    const auth = mockAuth('mentee')
    expect(checkPermission(auth, 'dashboard')).toBe(true)
    expect(checkPermission(auth, 'academy')).toBe(true)
    expect(checkPermission(auth, 'operations.workflow')).toBe(true)
  })

  it('collaborator has intermediate access', () => {
    const auth = mockAuth('collaborator')
    expect(checkPermission(auth, 'midia_analytics.performance')).toBe(true)
    expect(checkPermission(auth, 'midia_analytics.influencers')).toBe(false)
    expect(checkPermission(auth, 'business_plan.roas_cac_planner')).toBe(false)
    expect(checkPermission(auth, 'team')).toBe(false)
  })

  it('manager has full access except it matches owner', () => {
    const auth = mockAuth('manager')
    expect(checkPermission(auth, 'midia_analytics.influencers')).toBe(true)
    expect(checkPermission(auth, 'business_plan.sales_forecast')).toBe(true)
    expect(checkPermission(auth, 'integracoes')).toBe(true)
    expect(checkPermission(auth, 'team')).toBe(true)
  })
})

describe('canWrite', () => {
  it('admin can always write', () => {
    expect(canWrite(mockAuth('mentee', true))).toBe(true)
  })

  it('owner can write', () => {
    expect(canWrite(mockAuth('owner'))).toBe(true)
  })

  it('manager can write', () => {
    expect(canWrite(mockAuth('manager'))).toBe(true)
  })

  it('collaborator cannot write', () => {
    expect(canWrite(mockAuth('collaborator'))).toBe(false)
  })

  it('mentee cannot write', () => {
    expect(canWrite(mockAuth('mentee'))).toBe(false)
  })
})

describe('canReadSensitive', () => {
  it('admin can read sensitive', () => {
    expect(canReadSensitive(mockAuth('mentee', true))).toBe(true)
  })

  it('owner/manager/collaborator can read sensitive', () => {
    expect(canReadSensitive(mockAuth('owner'))).toBe(true)
    expect(canReadSensitive(mockAuth('manager'))).toBe(true)
    expect(canReadSensitive(mockAuth('collaborator'))).toBe(true)
  })

  it('mentee cannot read sensitive', () => {
    expect(canReadSensitive(mockAuth('mentee'))).toBe(false)
  })
})

// ── Scenario tests: attack vectors from the security audit ──

describe('attack scenario: mentee tries to access influencer data', () => {
  const mentee = mockAuth('mentee')

  it('checkPermission blocks influencer access', () => {
    expect(checkPermission(mentee, 'midia_analytics.influencers')).toBe(false)
  })

  it('canWrite blocks create/update/delete', () => {
    expect(canWrite(mentee)).toBe(false)
  })
})

describe('attack scenario: mentee tries to modify financial data', () => {
  const mentee = mockAuth('mentee')

  it('checkPermission blocks sales forecast', () => {
    expect(checkPermission(mentee, 'business_plan.sales_forecast')).toBe(false)
  })

  it('checkPermission blocks ROAS planner', () => {
    expect(checkPermission(mentee, 'business_plan.roas_cac_planner')).toBe(false)
  })

  it('checkPermission blocks marketplace access', () => {
    expect(checkPermission(mentee, 'marketplaces')).toBe(false)
  })
})

describe('attack scenario: collaborator tries team management', () => {
  const collab = mockAuth('collaborator')

  it('checkPermission blocks team management', () => {
    expect(checkPermission(collab, 'team')).toBe(false)
  })

  it('checkPermission blocks integrations', () => {
    expect(checkPermission(collab, 'integracoes')).toBe(false)
  })

  it('canWrite blocks destructive operations', () => {
    expect(canWrite(collab)).toBe(false)
  })
})

describe('custom permission overrides', () => {
  it('mentee with custom override can access specific area', () => {
    const auth: AuthSuccess = {
      user: { id: 'user-123', email: 'test@test.com' } as any,
      workspaceId: 'ws-456',
      role: 'mentee',
      permissions: resolvePermissions('mentee', {
        business_plan: { roas_cac_planner: true },
      }),
      isAdmin: false,
    }
    expect(checkPermission(auth, 'business_plan.roas_cac_planner')).toBe(true)
    // Other business_plan areas still blocked
    expect(checkPermission(auth, 'business_plan.sales_forecast')).toBe(false)
    // Other areas still blocked
    expect(checkPermission(auth, 'team')).toBe(false)
  })
})
