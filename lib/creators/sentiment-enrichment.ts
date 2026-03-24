// ═══════════════════════════════════════════════════════════════════════
// lib/creators/sentiment-enrichment.ts
// Transforms social mention sentiment into aggregated creator signals.
// Bridges Social Listening (Onda 1+2) → Creator Intelligence (Onda 3).
// ═══════════════════════════════════════════════════════════════════════

import * as db from './db'

export type SentimentAggregation = {
  creator_id: string
  handle: string
  total_mentions: number
  positive: number
  negative: number
  neutral: number
  unknown: number
  positive_ratio: number
  negative_ratio: number
  net_sentiment: number           // (positive - negative) / total — range [-1, 1]
  avg_engagement: number
  trend: 'improving' | 'declining' | 'stable' | 'insufficient_data'
}

/**
 * Aggregate sentiment for a single creator over a time window.
 */
export async function aggregateSentiment(
  workspaceId: string,
  creatorId: string,
  creatorHandle: string,
  daysBefore = 30,
): Promise<SentimentAggregation> {
  const { data } = await db.fetchMentionSignals(workspaceId, creatorHandle, daysBefore)
  const mentions = (data ?? []) as Array<{
    id: string; sentiment: string | null; engagement_count: number; published_at: string | null
  }>

  const total = mentions.length
  const positive = mentions.filter(m => m.sentiment === 'positive').length
  const negative = mentions.filter(m => m.sentiment === 'negative').length
  const neutral = mentions.filter(m => m.sentiment === 'neutral').length
  const unknown = total - positive - negative - neutral

  const positiveRatio = total > 0 ? positive / total : 0
  const negativeRatio = total > 0 ? negative / total : 0
  const netSentiment = total > 0 ? (positive - negative) / total : 0

  const avgEngagement = total > 0
    ? mentions.reduce((s, m) => s + (m.engagement_count ?? 0), 0) / total
    : 0

  // Trend: compare first half vs second half of the window
  const trend = computeTrend(mentions)

  return {
    creator_id: creatorId,
    handle: creatorHandle,
    total_mentions: total,
    positive,
    negative,
    neutral,
    unknown,
    positive_ratio: round4(positiveRatio),
    negative_ratio: round4(negativeRatio),
    net_sentiment: round4(netSentiment),
    avg_engagement: Math.round(avgEngagement),
    trend,
  }
}

/**
 * Aggregate sentiment for all active creators in a workspace.
 */
export async function aggregateAllCreators(workspaceId: string, daysBefore = 30): Promise<SentimentAggregation[]> {
  const { data } = await db.fetchCreators(workspaceId, { is_active: true })
  const creators = (data ?? []) as Array<{ id: string; primary_handle: string }>

  const results: SentimentAggregation[] = []
  for (const c of creators) {
    const agg = await aggregateSentiment(workspaceId, c.id, c.primary_handle, daysBefore)
    results.push(agg)
  }

  return results
}

// ── Internal helpers ─────────────────────────────────────────────────

function computeTrend(mentions: Array<{ sentiment: string | null; published_at: string | null }>): SentimentAggregation['trend'] {
  if (mentions.length < 4) return 'insufficient_data'

  const sorted = [...mentions]
    .filter(m => m.published_at)
    .sort((a, b) => new Date(a.published_at!).getTime() - new Date(b.published_at!).getTime())

  const mid = Math.floor(sorted.length / 2)
  const firstHalf = sorted.slice(0, mid)
  const secondHalf = sorted.slice(mid)

  const netFirst = halfNet(firstHalf)
  const netSecond = halfNet(secondHalf)

  const diff = netSecond - netFirst
  if (diff > 0.15) return 'improving'
  if (diff < -0.15) return 'declining'
  return 'stable'
}

function halfNet(items: Array<{ sentiment: string | null }>): number {
  if (items.length === 0) return 0
  const pos = items.filter(i => i.sentiment === 'positive').length
  const neg = items.filter(i => i.sentiment === 'negative').length
  return (pos - neg) / items.length
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000
}
