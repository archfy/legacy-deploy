// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/persistence.ts
// Persistence layer for Influencers Ops.
// View preferences and operational defaults persisted by workspace.
// ═══════════════════════════════════════════════════════════════════════

import type { ViewType } from './formats'
import type { Period } from '@/lib/performance/periods'

// ── View preferences (localStorage cache — not truth) ────────────────

const VIEW_KEY_PREFIX = 'bl_inf_view_'
const PERIOD_KEY_PREFIX = 'bl_inf_period_'

export function saveViewPreference(workspaceId: string, view: ViewType) {
  try { localStorage.setItem(`${VIEW_KEY_PREFIX}${workspaceId}`, view) }
  catch { /* ignore */ }
}

export function loadViewPreference(workspaceId: string): ViewType | null {
  try {
    const val = localStorage.getItem(`${VIEW_KEY_PREFIX}${workspaceId}`)
    if (val && ['consolidado', 'macro', 'micro', 'ranking'].includes(val)) return val as ViewType
    return null
  } catch { return null }
}

export function savePeriodPreference(workspaceId: string, period: Period) {
  try { localStorage.setItem(`${PERIOD_KEY_PREFIX}${workspaceId}`, period) }
  catch { /* ignore */ }
}

export function loadPeriodPreference(workspaceId: string): Period | null {
  try {
    const val = localStorage.getItem(`${PERIOD_KEY_PREFIX}${workspaceId}`)
    return val as Period | null
  } catch { return null }
}

// ── Yampi dismiss state ──────────────────────────────────────────────

export function isYampiDismissed(workspaceId: string): boolean {
  try { return localStorage.getItem(`bl_inf_yampi_dismissed_${workspaceId}`) === '1' }
  catch { return false }
}

export function setYampiDismissed(workspaceId: string, dismissed: boolean) {
  try {
    if (dismissed) localStorage.setItem(`bl_inf_yampi_dismissed_${workspaceId}`, '1')
    else localStorage.removeItem(`bl_inf_yampi_dismissed_${workspaceId}`)
  } catch { /* ignore */ }
}
