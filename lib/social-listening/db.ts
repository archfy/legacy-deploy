// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/db.ts
// ═══════════════════════════════════════════════════════════════════════
// Typed Supabase helpers for Social Listening.
// Single cast point — all `as` casts concentrated here.
// ═══════════════════════════════════════════════════════════════════════

import { createAdminClient } from '@/lib/supabase/admin'
// Types: Watchlist, WatchKeyword, WatchCreator, Mention, Comment, SocialAlert, AlertRule
// (BroadClient returns `any` so types are documented, not imported)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type BroadClient = { from: (table: string) => any; rpc: (fn: string, params: Record<string, unknown>) => any }

export function db(): BroadClient {
  return createAdminClient() as unknown as BroadClient
}

// ── Typed row shapes for scan queries ──

export type KeywordRow = { keyword: string; match_type: string }
export type CreatorRow = { handle: string }

// ── Watchlists ──

export async function fetchWatchlists(workspaceId: string) {
  return db()
    .from('social_watchlists')
    .select('*')
    .eq('workspace_id', workspaceId)
    .neq('status', 'archived')
    .order('created_at', { ascending: false })
}

export async function fetchWatchlistById(id: string, workspaceId: string) {
  return db()
    .from('social_watchlists')
    .select('*')
    .eq('id', id)
    .eq('workspace_id', workspaceId)
    .single()
}

export async function createWatchlist(workspaceId: string, name: string, description = '') {
  return db()
    .from('social_watchlists')
    .insert({ workspace_id: workspaceId, name: name.trim(), description: description.trim() })
    .select()
    .single()
}

export async function updateWatchlistStatus(id: string, workspaceId: string, status: string) {
  return db()
    .from('social_watchlists')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('workspace_id', workspaceId)
}

// ── Watch Keywords ──

export async function fetchWatchKeywords(watchlistId: string) {
  return db()
    .from('social_watch_keywords')
    .select('*')
    .eq('watchlist_id', watchlistId)
    .order('created_at', { ascending: false })
}

export async function addWatchKeyword(watchlistId: string, keyword: string, matchType = 'contains') {
  return db()
    .from('social_watch_keywords')
    .insert({ watchlist_id: watchlistId, keyword: keyword.trim(), match_type: matchType })
    .select()
    .single()
}

export async function deleteWatchKeyword(id: string) {
  return db().from('social_watch_keywords').delete().eq('id', id)
}

// ── Watch Creators ──

export async function fetchWatchCreators(watchlistId: string) {
  return db()
    .from('social_watch_creators')
    .select('*')
    .eq('watchlist_id', watchlistId)
    .order('created_at', { ascending: false })
}

export async function addWatchCreator(watchlistId: string, username: string, platform = 'instagram', monitorType = 'all') {
  return db()
    .from('social_watch_creators')
    .insert({ watchlist_id: watchlistId, creator_username: username.trim(), creator_platform: platform, monitor_type: monitorType })
    .select()
    .single()
}

export async function deleteWatchCreator(id: string) {
  return db().from('social_watch_creators').delete().eq('id', id)
}

// ── Mentions ──

export async function fetchMentions(
  workspaceId: string,
  params: { limit?: number; offset?: number; mention_type?: string; sentiment?: string; status?: string },
) {
  let query = db()
    .from('social_mentions')
    .select('*', { count: 'exact' })
    .eq('workspace_id', workspaceId)
    .order('timestamp', { ascending: false })
    .limit(params.limit ?? 30)

  if (params.offset) query = query.range(params.offset, params.offset + (params.limit ?? 30) - 1)
  if (params.mention_type) query = query.eq('mention_type', params.mention_type)
  if (params.sentiment) query = query.eq('sentiment', params.sentiment)
  if (params.status) query = query.eq('status', params.status)

  return query as unknown
}

export async function fetchMentionStats(workspaceId: string, dateFrom: string, dateTo: string) {
  const { data, error } = await db()
    .from('social_mentions')
    .select('mention_type, sentiment')
    .eq('workspace_id', workspaceId)
    .gte('timestamp', dateFrom)
    .lte('timestamp', dateTo) as { data: Array<{ mention_type: string | null; sentiment: string | null }> | null; error: unknown }

  if (error || !data) return { data: null, error }

  const byType: Record<string, number> = {}
  const bySentiment: Record<string, number> = {}
  for (const row of data) {
    const t = row.mention_type ?? 'unknown'
    const s = row.sentiment ?? 'unknown'
    byType[t] = (byType[t] ?? 0) + 1
    bySentiment[s] = (bySentiment[s] ?? 0) + 1
  }

  return { data: { total: data.length, by_type: byType, by_sentiment: bySentiment }, error: null }
}

// ── Comments ──

export async function fetchComments(workspaceId: string, mentionId: string, limit = 20) {
  return db()
    .from('social_comments')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('mention_id', mentionId)
    .order('published_at', { ascending: false })
    .limit(limit)
}

// ── Alerts ──

export async function fetchAlerts(
  workspaceId: string,
  params: { status?: string; severity?: string; limit?: number },
) {
  let query = db()
    .from('social_alerts')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(params.limit ?? 20)

  if (params.status) query = query.eq('status', params.status)
  if (params.severity) query = query.eq('severity', params.severity)

  return query
}

export async function countUnreadAlerts(workspaceId: string) {
  const { count, error } = await db()
    .from('social_alerts')
    .select('*', { count: 'exact', head: true })
    .eq('workspace_id', workspaceId)
    .eq('status', 'unread')

  return { count: count ?? 0, error }
}

export async function updateAlertStatus(id: string, workspaceId: string, status: string) {
  return db()
    .from('social_alerts')
    .update({ status })
    .eq('id', id)
    .eq('workspace_id', workspaceId)
}

export async function markAllAlertsRead(workspaceId: string) {
  return db()
    .from('social_alerts')
    .update({ status: 'read' })
    .eq('workspace_id', workspaceId)
    .eq('status', 'unread')
}

export async function createAlert(
  workspaceId: string,
  ruleId: string | null,
  severity: string,
  title: string,
  body: string,
  data: Record<string, unknown>,
) {
  return db()
    .from('social_alerts')
    .insert({ workspace_id: workspaceId, alert_rule_id: ruleId, severity, title, body, data })
    .select()
    .single()
}

// ── Alert Rules ──

export async function fetchAlertRules(workspaceId: string) {
  return db()
    .from('social_alert_rules')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
}

export async function createAlertRule(
  workspaceId: string,
  name: string,
  ruleType: string,
  config: Record<string, unknown>,
  createdBy?: string,
) {
  return db()
    .from('social_alert_rules')
    .insert({ workspace_id: workspaceId, name: name.trim(), rule_type: ruleType, config, created_by: createdBy })
    .select()
    .single()
}

export async function toggleAlertRule(id: string, workspaceId: string, isActive: boolean) {
  return db()
    .from('social_alert_rules')
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('workspace_id', workspaceId)
}

export async function deleteAlertRule(id: string, workspaceId: string) {
  return db()
    .from('social_alert_rules')
    .delete()
    .eq('id', id)
    .eq('workspace_id', workspaceId)
}

// ── Scan-related queries (used by engine, scheduler, dedup, comments) ──

export async function fetchWatchlistForScan(watchlistId: string, workspaceId: string) {
  return db().from('social_watchlists').select('*').eq('id', watchlistId).eq('workspace_id', workspaceId).single()
}

export async function fetchWatchlistKeywordsForScan(watchlistId: string): Promise<{ data: KeywordRow[] | null; error: unknown }> {
  return db().from('social_watch_keywords').select('keyword, match_type').eq('watchlist_id', watchlistId)
}

export async function fetchWatchlistCreatorsForScan(watchlistId: string): Promise<{ data: CreatorRow[] | null; error: unknown }> {
  return db().from('social_watch_creators').select('handle').eq('watchlist_id', watchlistId)
}

export async function upsertMention(mention: Record<string, unknown>) {
  return db().from('social_mentions').upsert(mention, { onConflict: 'workspace_id,platform,media_id' })
}

export async function updateWatchlistScanStatus(watchlistId: string, updates: Record<string, unknown>) {
  return db().from('social_watchlists').update(updates).eq('id', watchlistId)
}

export async function fetchActiveAlertRules(workspaceId: string) {
  return db().from('social_alert_rules').select('*').eq('workspace_id', workspaceId).eq('is_active', true)
}

export async function countMentionsSince(workspaceId: string, since: string, filters?: { sentiment?: string }) {
  let q = db().from('social_mentions').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).gte('created_at', since)
  if (filters?.sentiment) q = q.eq('sentiment', filters.sentiment)
  return q
}

export async function fetchActiveWatchlists(workspaceId: string) {
  return db().from('social_watchlists').select('id, name, scan_cursor').eq('workspace_id', workspaceId).eq('status', 'active')
}

export async function updateWatchlistCursor(watchlistId: string, cursor: string) {
  return db().from('social_watchlists').update({ scan_cursor: cursor, updated_at: new Date().toISOString() }).eq('id', watchlistId)
}

// ── Dedup queries ──

export async function checkIngestEvent(workspaceId: string, platform: string, eventKey: string) {
  return db().from('social_ingest_events').select('id').eq('workspace_id', workspaceId).eq('platform', platform).eq('event_key', eventKey).limit(1)
}

export async function upsertIngestEvent(event: Record<string, unknown>) {
  return db().from('social_ingest_events').upsert(event, { onConflict: 'workspace_id,platform,event_key' })
}

export async function checkCommentExists(workspaceId: string, sourceId: string) {
  return db().from('social_comments').select('id').eq('workspace_id', workspaceId).eq('source_id', sourceId).limit(1)
}

export async function upsertComment(comment: Record<string, unknown>) {
  return db().from('social_comments').upsert(comment, { onConflict: 'workspace_id,source_id' })
}

// ── Provider/connector queries ──

export async function fetchIntegration(workspaceId: string, provider: string) {
  return db().from('workspace_integrations').select('id, status, credentials_encrypted, metadata, token_expires_at').eq('workspace_id', workspaceId).eq('provider', provider).limit(1)
}

export async function fetchIntegrationForFetch(workspaceId: string, provider: string) {
  return db().from('workspace_integrations').select('credentials_encrypted, metadata, status').eq('workspace_id', workspaceId).eq('provider', provider).limit(1).single()
}

// ── Calibration snapshots ──

export async function upsertCalibrationSnapshot(snapshot: Record<string, unknown>) {
  return db().from('social_calibration_snapshots').upsert(snapshot, { onConflict: 'workspace_id,platform,snapshot_date' })
}

export async function fetchCalibrationHistory(workspaceId: string, days = 30) {
  const since = new Date(Date.now() - days * 86400000).toISOString().split('T')[0]
  return db().from('social_calibration_snapshots').select('*').eq('workspace_id', workspaceId).gte('snapshot_date', since).order('snapshot_date', { ascending: false })
}

// ── Incidents ──

export async function recordIncident(incident: Record<string, unknown>) {
  return db().from('social_incidents').insert(incident)
}

export async function fetchRecentIncidents(workspaceId: string, hours = 24) {
  const since = new Date(Date.now() - hours * 3600000).toISOString()
  return db().from('social_incidents').select('*').eq('workspace_id', workspaceId).gte('created_at', since).order('created_at', { ascending: false })
}

export async function countIncidentsByCode(workspaceId: string, code: string, hours = 24) {
  const since = new Date(Date.now() - hours * 3600000).toISOString()
  return db().from('social_incidents').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('alert_code', code).gte('created_at', since)
}

export async function resolveIncident(incidentId: string) {
  return db().from('social_incidents').update({ resolved: true, resolved_at: new Date().toISOString() }).eq('id', incidentId)
}

// ── Rate limit state ──

export async function fetchRateLimitState(workspaceId: string) {
  return db().from('social_rate_limit_state').select('*').eq('workspace_id', workspaceId).single()
}

export async function upsertRateLimitState(workspaceId: string, windowStart: string, requestCount: number) {
  return db().from('social_rate_limit_state').upsert({
    workspace_id: workspaceId,
    window_start: windowStart,
    request_count: requestCount,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'workspace_id' })
}
