// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/ranking.ts
// Ranking and sorting for Influencers Ops subdomain.
// Extracted from InfluencersTab.tsx ranking view logic.
// ═══════════════════════════════════════════════════════════════════════

import type { InfluencerPerformance } from './performance'

export type RankedInfluencer = InfluencerPerformance & {
  trend: number | null
}

/**
 * Rank influencers by revenue desc, compute trend vs previous period.
 * Only active influencers with data are included.
 */
export function rankInfluencers(items: InfluencerPerformance[]): RankedInfluencer[] {
  return items
    .filter(i => i.is_active && (i.total_orders > 0 || i.total_revenue > 0))
    .map(i => {
      const trend = i.prev_revenue !== undefined && i.prev_revenue > 0
        ? ((i.total_revenue - i.prev_revenue) / i.prev_revenue * 100)
        : null
      return { ...i, trend }
    })
    .sort((a, b) => b.total_revenue - a.total_revenue)
}
