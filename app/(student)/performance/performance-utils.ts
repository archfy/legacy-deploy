// ============================================================
// Performance Dashboard — re-export shim
// Logic has been extracted to lib/performance/*.
// This file exists for backward compatibility with existing imports.
// ============================================================

// Periods
export { type Period, PERIODS_FULL as PERIODS, toDateStr, nowMs, getBrazilNow as getBrazilNowAdjusted, resolvePeriod as getDateRange_internal, resolveComparison as getComparisonRange_internal } from '@/lib/performance/periods'
export type { DateRange } from '@/lib/performance/periods'

// Dashboard
export { type RawMetrics, type DerivedMetrics, type Integration, EMPTY_RAW, deriveMetrics } from '@/lib/performance/dashboard'

// Goals
export { type Goals } from '@/lib/performance/goals'

// Insights
export { type Insight, generateInsights } from '@/lib/performance/insights'

// Format
export { fmtCurrency, fmtNumber, fmtCompact, n } from '@/lib/performance/format'

// Sync types (kept here — UI-only)
export type SyncSourceStatus = 'idle' | 'syncing' | 'success' | 'error'
export type SyncSource = {
  key: string; label: string; provider: string
  connected: boolean; status: SyncSourceStatus; error?: string
  isWebhook?: boolean
}
export type MetricsRequestExtraValue = string | number | boolean | null | undefined

// Period resolution — adapter to match old signature
import { resolvePeriod, resolveComparison, type Period as P } from '@/lib/performance/periods'

export function getDateRange(period: P, customFrom: string, customTo: string) {
  return resolvePeriod(period as P, customFrom, customTo)
}

export function getComparisonRange(period: P, range: { date_from: string; date_to: string }) {
  return resolveComparison(period as P, range)
}
