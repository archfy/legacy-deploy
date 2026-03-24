// ═══════════════════════════════════════════════════════════════════════
// lib/creators/health.ts
// Creator Health Score computation.
// Signals: mention frequency, sentiment trend, engagement, watchlist
// presence, negative alerts, activity consistency.
// ═══════════════════════════════════════════════════════════════════════

import * as db from './db'
import { logCreator, withTiming } from './observability'
import { tierFromScore, type HealthSignals, type CreatorHealthScore, type HealthTier } from './contracts'

// ── Signal weights (sum = 1.0) ───────────────────────────────────────

const WEIGHTS = {
  mention_frequency: 0.20,
  sentiment_trend: 0.20,
  recent_engagement: 0.20,
  watchlist_presence: 0.10,
  negative_alert_count: 0.15,
  activity_consistency: 0.15,
} as const

// ── Normalization helpers (0–100 range) ──────────────────────────────

function normMentionFrequency(count: number): number {
  // 0 mentions → 0; 1–5 → 20–60; 6–20 → 60–90; 20+ → 90–100
  if (count <= 0) return 0
  if (count <= 5) return 20 + (count / 5) * 40
  if (count <= 20) return 60 + ((count - 5) / 15) * 30
  return Math.min(100, 90 + (count - 20) * 0.5)
}

function normSentimentTrend(positiveRatio: number): number {
  // ratio 0–1 → score 0–100
  return Math.round(positiveRatio * 100)
}

function normEngagement(avgEngagement: number): number {
  // 0 → 0; 100 → 50; 1000 → 80; 10000+ → 100
  if (avgEngagement <= 0) return 0
  return Math.min(100, Math.round(Math.log10(avgEngagement + 1) * 25))
}

function normWatchlistPresence(count: number): number {
  // 0 → 0; 1 → 50; 2 → 75; 3+ → 100
  if (count <= 0) return 0
  if (count === 1) return 50
  if (count === 2) return 75
  return 100
}

function normNegativeAlerts(count: number): number {
  // Inverted: 0 alerts → 100; 1 → 70; 2 → 40; 3+ → 10
  if (count <= 0) return 100
  if (count === 1) return 70
  if (count === 2) return 40
  return 10
}

function normConsistency(mentionDates: string[]): number {
  // Measures how spread out mentions are over the last 30 days.
  // Perfectly spread → 100; all clustered → lower.
  if (mentionDates.length <= 1) return mentionDates.length === 1 ? 30 : 0

  const now = Date.now()
  const dayBuckets = new Set<number>()
  for (const d of mentionDates) {
    const daysAgo = Math.floor((now - new Date(d).getTime()) / 86400000)
    if (daysAgo >= 0 && daysAgo < 30) dayBuckets.add(daysAgo)
  }
  // Score = unique days with activity / 30 × 100
  return Math.round((dayBuckets.size / 30) * 100)
}

// ── Main computation ─────────────────────────────────────────────────

export async function computeHealthScore(creatorId: string, workspaceId: string, creatorHandle: string): Promise<{
  score: CreatorHealthScore | null
  error: string | null
}> {
  const { result, duration_ms } = await withTiming(async () => {
    // Gather signals from Social Listening
    const [mentionsRes, alertsRes, watchlistRes] = await Promise.all([
      db.fetchMentionSignals(workspaceId, creatorHandle, 30),
      db.fetchAlertSignals(workspaceId, creatorHandle, 30),
      db.fetchWatchlistPresence(workspaceId, creatorHandle),
    ])

    const mentions = (mentionsRes.data ?? []) as Array<{
      id: string; sentiment: string | null; engagement_count: number; published_at: string | null
    }>
    const allAlerts = (alertsRes.data ?? []) as Array<{ id: string; severity: string; payload?: string }>
    // Filter alerts by creator handle in application layer
    const alerts = allAlerts.filter(a => {
      try {
        const p = typeof a.payload === 'string' ? JSON.parse(a.payload) : a.payload
        return p?.creator_handle === creatorHandle
      } catch { return false }
    })
    const watchlists = (watchlistRes.data ?? []) as Array<{ id: string }>

    // Compute raw signals
    const mentionCount = mentions.length
    const positiveCount = mentions.filter(m => m.sentiment === 'positive').length
    const negativeCount = mentions.filter(m => m.sentiment === 'negative').length
    const totalSentimentable = positiveCount + negativeCount + mentions.filter(m => m.sentiment === 'neutral').length
    const positiveRatio = totalSentimentable > 0 ? positiveCount / totalSentimentable : 0.5
    const avgEngagement = mentionCount > 0
      ? mentions.reduce((s, m) => s + (m.engagement_count ?? 0), 0) / mentionCount
      : 0
    const negativeAlertCount = alerts.filter(a => a.severity === 'high' || a.severity === 'critical').length
    const mentionDates = mentions.map(m => m.published_at).filter(Boolean) as string[]

    // Normalize to 0–100
    const signals: HealthSignals = {
      mention_frequency: normMentionFrequency(mentionCount),
      sentiment_trend: normSentimentTrend(positiveRatio),
      recent_engagement: normEngagement(avgEngagement),
      watchlist_presence: normWatchlistPresence(watchlists.length),
      negative_alert_count: normNegativeAlerts(negativeAlertCount),
      activity_consistency: normConsistency(mentionDates),
    }

    // Weighted sum
    const score = Math.round(
      signals.mention_frequency * WEIGHTS.mention_frequency +
      signals.sentiment_trend * WEIGHTS.sentiment_trend +
      signals.recent_engagement * WEIGHTS.recent_engagement +
      signals.watchlist_presence * WEIGHTS.watchlist_presence +
      signals.negative_alert_count * WEIGHTS.negative_alert_count +
      signals.activity_consistency * WEIGHTS.activity_consistency,
    )

    const tier: HealthTier = tierFromScore(score)

    // Persist
    const { data, error } = await db.insertHealthScore({
      creator_id: creatorId,
      workspace_id: workspaceId,
      score,
      tier,
      signals_json: signals as unknown as Record<string, unknown>,
    })

    if (error) return { score: null, error: String(error) }

    return { score: data as CreatorHealthScore, error: null }
  })

  logCreator('creator_health_computed', {
    workspace_id: workspaceId,
    duration_ms,
    data: {
      creator_id: creatorId,
      score: result.score?.score ?? null,
      tier: result.score?.tier ?? null,
    },
  })

  return result
}

/**
 * Get the latest health score for a creator (no re-computation).
 */
export async function getLatestHealth(creatorId: string, workspaceId: string): Promise<{
  score: CreatorHealthScore | null
  error: string | null
}> {
  const { data, error } = await db.fetchLatestHealthScore(creatorId, workspaceId)
  if (error) return { score: null, error: String(error) }
  return { score: data as CreatorHealthScore, error: null }
}

/**
 * Ranked list of creators by health score (for super-creators view).
 */
export async function getRankedCreators(workspaceId: string, opts?: { tier?: string; limit?: number }): Promise<{
  ranked: Array<CreatorHealthScore & { creator_profiles: Record<string, unknown> }>
  error: string | null
}> {
  const { data, error } = await db.fetchHealthScores(workspaceId, opts)
  if (error) return { ranked: [], error: String(error) }
  return { ranked: (data ?? []) as Array<CreatorHealthScore & { creator_profiles: Record<string, unknown> }>, error: null }
}
