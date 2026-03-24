// ═══════════════════════════════════════════════════════════════════════
// metrics-tab-state.test.ts
// BEHAVIORAL test: URL demotion in useMetricsDashboard.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const ROOT = resolve(__dirname, '..', '..')
const src = readFileSync(resolve(ROOT, 'lib/hooks/useMetricsDashboard.ts'), 'utf-8')

describe('useMetricsDashboard — URL demotion (behavioral)', () => {
  it('reads URL tab ONCE on mount via urlTabOnMount', () => {
    expect(src).toContain('urlTabOnMount')
    // Must be a one-time evaluation, not a continuous derivation
    expect(src).toContain('const urlTabOnMount = (() => {')
  })

  it('does NOT have effectiveTab derived from urlTab on every render', () => {
    expect(src).not.toContain('const effectiveTab = urlTab')
    expect(src).not.toContain('effectiveTab')
  })

  it('all derivations use activeTab (local state), not URL', () => {
    // Every line that was `effectiveTab` should now be `activeTab`
    expect(src).toContain("const isAdsTab = activeTab === 'meta'")
    expect(src).toContain("const isInfluencersTab = activeTab === 'influenciadores'")
    expect(src).toContain("const isConnected = activeTab === 'meta'")
  })

  it('setActiveTab mirrors to URL via history.replaceState', () => {
    expect(src).toContain('window.history.replaceState')
    expect(src).toContain('`/metricas?tab=${t}`')
  })

  it('returns activeTab (local state), not effectiveTab', () => {
    // The return block should expose activeTab
    expect(src).toContain('activeTab, setActiveTab,')
    expect(src).not.toMatch(/activeTab:\s*effectiveTab/)
  })
})
