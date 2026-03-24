// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/mentions.ts
// Mentions service — query, filter, stats for social mentions.
// Transplanted from: social-listening.service.ts (getMentions, getMentionStats)
// ═══════════════════════════════════════════════════════════════════════

import * as db from './db'
import { logSocial, withTiming } from './observability'

export async function listMentions(
  workspaceId: string,
  params: { limit?: number; offset?: number; mention_type?: string; sentiment?: string; status?: string },
) {
  const { result, duration_ms } = await withTiming(() => db.fetchMentions(workspaceId, params))
  const { data, error, count } = result as { data: unknown[] | null; error: unknown; count: number | null }

  logSocial('mention_list_fetched', {
    workspace_id: workspaceId,
    duration_ms,
    data: { count: data?.length ?? 0, total: count },
  })

  return {
    mentions: data ?? [],
    total: count ?? 0,
    has_next: (data?.length ?? 0) >= (params.limit ?? 30),
    error,
  }
}

export async function getMentionStats(workspaceId: string, period = '30d') {
  const now = new Date()
  const daysMap: Record<string, number> = { '7d': 7, '30d': 30, '3m': 90 }
  const days = daysMap[period] ?? 30
  const dateFrom = new Date(now.getTime() - days * 86400000).toISOString()
  const dateTo = now.toISOString()

  const { result, duration_ms } = await withTiming(() => db.fetchMentionStats(workspaceId, dateFrom, dateTo))
  const { data, error } = result

  logSocial('mention_stats_computed', {
    workspace_id: workspaceId,
    duration_ms,
    data: { period, total: (data as Record<string, unknown>)?.total ?? 0 },
  })

  return { stats: data ? { ...data as Record<string, unknown>, period } : null, error }
}
