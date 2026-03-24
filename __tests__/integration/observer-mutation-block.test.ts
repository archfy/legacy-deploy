/* ═══ MÓDULO: Tests — MutationBlock ═══
   ID: T02
   ORIGEM: "POST/PUT/PATCH/DELETE bloqueados estruturalmente" + "403 observer_read_only_mode"
   DEPENDE DE: M06 (ObserverGuard)
═══ */

import { describe, it, expect } from 'vitest'
import { isWriteMethod, isObserverManagementRoute } from '@/lib/observer/guard'

describe('ObserverGuard — isWriteMethod', () => {
  it('blocks POST', () => expect(isWriteMethod('POST')).toBe(true))
  it('blocks PUT', () => expect(isWriteMethod('PUT')).toBe(true))
  it('blocks PATCH', () => expect(isWriteMethod('PATCH')).toBe(true))
  it('blocks DELETE', () => expect(isWriteMethod('DELETE')).toBe(true))

  it('allows GET', () => expect(isWriteMethod('GET')).toBe(false))
  it('allows HEAD', () => expect(isWriteMethod('HEAD')).toBe(false))
  it('allows OPTIONS', () => expect(isWriteMethod('OPTIONS')).toBe(false))

  it('is case-insensitive via toUpperCase', () => {
    expect(isWriteMethod('post')).toBe(true) // function does toUpperCase internally
  })
})

describe('ObserverGuard — isObserverManagementRoute', () => {
  it('exempts observer start route', () => {
    expect(isObserverManagementRoute('/api/admin/observer/start')).toBe(true)
  })

  it('exempts observer stop route', () => {
    expect(isObserverManagementRoute('/api/admin/observer/stop')).toBe(true)
  })

  it('exempts observer context route', () => {
    expect(isObserverManagementRoute('/api/admin/observer/context')).toBe(true)
  })

  it('exempts observer audit route', () => {
    expect(isObserverManagementRoute('/api/admin/observer/audit')).toBe(true)
  })

  it('does NOT exempt normal API routes', () => {
    expect(isObserverManagementRoute('/api/influencers')).toBe(false)
    expect(isObserverManagementRoute('/api/sales-forecast')).toBe(false)
    expect(isObserverManagementRoute('/api/integrations/disconnect')).toBe(false)
    expect(isObserverManagementRoute('/api/admin/impersonate')).toBe(false)
    expect(isObserverManagementRoute('/api/team/invite')).toBe(false)
  })
})

describe('ObserverGuard — mutation blocking attack scenarios', () => {
  it('attacker tries POST to create influencer in observer mode → blocked', () => {
    expect(isWriteMethod('POST')).toBe(true)
    expect(isObserverManagementRoute('/api/influencers')).toBe(false)
    // → middleware returns 403 observer_read_only_mode
  })

  it('attacker tries DELETE to remove integration in observer mode → blocked', () => {
    expect(isWriteMethod('DELETE')).toBe(true)
    expect(isObserverManagementRoute('/api/integrations/disconnect')).toBe(false)
  })

  it('attacker tries PUT to modify sales forecast in observer mode → blocked', () => {
    expect(isWriteMethod('PUT')).toBe(true)
    expect(isObserverManagementRoute('/api/sales-forecast')).toBe(false)
  })

  it('attacker tries PATCH to change permissions in observer mode → blocked', () => {
    expect(isWriteMethod('PATCH')).toBe(true)
    expect(isObserverManagementRoute('/api/team/permissions')).toBe(false)
  })

  it('legitimate observer reads data via GET → allowed', () => {
    expect(isWriteMethod('GET')).toBe(false)
    // → middleware lets through, guard returns null
  })

  it('observer can still manage their own session (exempt routes)', () => {
    expect(isWriteMethod('POST')).toBe(true)
    expect(isObserverManagementRoute('/api/admin/observer/stop')).toBe(true)
    // → middleware exempts observer management routes from blocking
  })
})
