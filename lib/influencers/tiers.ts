// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/tiers.ts
// Tier classification for Influencers Ops subdomain.
// ═══════════════════════════════════════════════════════════════════════

export type Tier = 'macro' | 'micro'
export type FeeType = 'fixed' | 'commission' | 'fixed_commission' | 'barter'

export const FEE_TYPES: { key: FeeType; label: string }[] = [
  { key: 'fixed', label: 'Fixo' },
  { key: 'commission', label: 'Comissão' },
  { key: 'fixed_commission', label: 'Fixo + Comissão' },
  { key: 'barter', label: 'Permuta' },
]

export const NICHES = ['Saude', 'Beleza', 'Fitness', 'Lifestyle', 'Alimentacao', 'Outro'] as const

export const CONTENT_TYPES = [
  { key: 'stories' as const, label: 'Stories' },
  { key: 'reels' as const, label: 'Reels' },
  { key: 'feed' as const, label: 'Feed' },
  { key: 'live' as const, label: 'Live' },
]

export type ContentType = 'stories' | 'reels' | 'feed' | 'live'

export function filterByTier<T extends { tier: string }>(items: T[], tier: Tier): T[] {
  return items.filter(i => i.tier === tier)
}

export type TierStats = { count: number; revenue: number; cost: number; avgRoas: number | null }

export function computeTierStats(list: { total_revenue: number; total_cost: number; total_orders: number; roas: number | null }[]): TierStats {
  const count = list.length
  const revenue = list.reduce((s, d) => s + d.total_revenue, 0)
  const cost = list.reduce((s, d) => s + d.total_cost, 0)
  const withRoas = list.filter(d => d.roas !== null && d.total_orders > 0)
  const avgRoas = withRoas.length > 0 ? withRoas.reduce((s, d) => s + (d.roas ?? 0), 0) / withRoas.length : null
  return { count, revenue, cost, avgRoas }
}
