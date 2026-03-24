// ═══════════════════════════════════════════════════════════════════════
// lib/marketplaces/tax-policy.ts
// ═══════════════════════════════════════════════════════════════════════
// Fiscal snapshot policy for marketplace tax configurations.
//
// CORE RULE: tax rates are NEVER retroactively applied.
//
// Semantics:
//   1. SNAPSHOT: Each manual metric row stores the tax rates that were
//      active at the time of entry. This is the "fiscal snapshot" —
//      it reflects what the operator saw when they entered the data.
//
//   2. PROPAGATION: When tax config changes, only the current month
//      and future entries are updated. Past months are immutable.
//
//   3. CORRECTION: To fix a past month's tax rates, the operator must
//      explicitly re-enter the data for that month. The system will
//      NOT silently recompute historical margins.
//
//   4. AUDIT: Every tax config change logs the old and new values
//      with drift detection. The propagation response includes the
//      policy description and affected month boundary.
//
// This module provides constants, types, and helpers that formalize
// these rules for use across routes and tests.
// ═══════════════════════════════════════════════════════════════════════

/** The policy identifier — used in logs, responses, and tests */
export const TAX_POLICY_ID = 'current_month_only' as const

/** Human-readable policy description (PT-BR) */
export const TAX_POLICY_DESCRIPTION =
  'Taxas aplicadas apenas ao mês corrente e futuro. Meses anteriores mantêm taxas originais (snapshot fiscal).'

/** Human-readable policy description (EN) */
export const TAX_POLICY_DESCRIPTION_EN =
  'Tax rates apply to current month and forward only. Past months retain their original rates (fiscal snapshot).'

/**
 * Get the propagation boundary — the earliest date that a config
 * change should affect.
 *
 * @returns YYYY-MM-01 for the current month
 */
export function getPropagationBoundary(): string {
  return new Date().toISOString().slice(0, 7) + '-01'
}

/**
 * Determine if a date falls within the propagation window
 * (current month or later).
 */
export function isWithinPropagationWindow(date: string): boolean {
  return date >= getPropagationBoundary()
}

/**
 * Build the propagation response object for tax-config PUT.
 */
export function buildPropagationResponse(config: Record<string, unknown>) {
  const boundary = getPropagationBoundary()
  return {
    success: true,
    config,
    propagation: {
      currentMonth: boundary,
      policy: TAX_POLICY_DESCRIPTION,
      policyId: TAX_POLICY_ID,
      affectedRange: `>= ${boundary}`,
    },
  }
}
