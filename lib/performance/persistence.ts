// ═══════════════════════════════════════════════════════════════════════
// lib/performance/persistence.ts
// Persistence layer for Performance Intelligence.
// Goals/metas are persisted in Supabase (workspace_performance_goals).
// localStorage serves ONLY as cache/fallback — never as truth.
// ═══════════════════════════════════════════════════════════════════════

import { createAdminClient } from '@/lib/supabase/admin'
import type { Goals } from './goals'

// ── Goals persistence (DB-backed) ────────────────────────────────────

export async function loadGoals(workspaceId: string, year: number, month: number): Promise<Goals | null> {
  const db = createAdminClient()
  const { data } = await db
    .from('workspace_performance_goals')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('year', year)
    .eq('month', month)
    .maybeSingle()

  if (!data) return null

  return {
    meta_receita: Number(data.meta_receita) || 0,
    meta_investimento: Number(data.meta_investimento) || 0,
    meta_cps: Number(data.meta_cps) || 0,
    meta_conversao: Number(data.meta_conversao) || 0,
    meta_ticket: Number(data.meta_ticket) || 0,
    meta_roas: Number(data.meta_roas) || 0,
    days_in_month: Number(data.days_in_month) || 30,
    current_day: Number(data.current_day) || 1,
  }
}

export async function saveGoals(workspaceId: string, year: number, month: number, goals: NonNullable<Goals>): Promise<boolean> {
  const db = createAdminClient()
  const { error } = await db
    .from('workspace_performance_goals')
    .upsert({
      workspace_id: workspaceId,
      year,
      month,
      meta_receita: goals.meta_receita,
      meta_investimento: goals.meta_investimento,
      meta_cps: goals.meta_cps,
      meta_conversao: goals.meta_conversao,
      meta_ticket: goals.meta_ticket,
      meta_roas: goals.meta_roas,
      days_in_month: goals.days_in_month,
      current_day: goals.current_day,
    }, { onConflict: 'workspace_id,year,month' })

  return !error
}

// ── Client-side goals cache (localStorage as transient fallback) ─────

const GOALS_CACHE_PREFIX = 'bl_goals_cache_'
const GOALS_CACHE_TTL = 5 * 60 * 1000 // 5 min

export function cacheGoalsLocally(workspaceId: string, year: number, month: number, goals: Goals) {
  try {
    const key = `${GOALS_CACHE_PREFIX}${workspaceId}_${year}_${month}`
    localStorage.setItem(key, JSON.stringify({ goals, cachedAt: Date.now() }))
  } catch { /* localStorage unavailable — ignore */ }
}

export function readGoalsCacheLocally(workspaceId: string, year: number, month: number): Goals | null {
  try {
    const key = `${GOALS_CACHE_PREFIX}${workspaceId}_${year}_${month}`
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (Date.now() - parsed.cachedAt > GOALS_CACHE_TTL) {
      localStorage.removeItem(key)
      return null
    }
    return parsed.goals as Goals
  } catch { return null }
}

// ── Sync state persistence ───────────────────────────────────────────

const SYNC_PREFIX = 'bl_perf_sync_'

export function getLastSyncTime(workspaceId: string): number | null {
  try {
    const val = localStorage.getItem(`${SYNC_PREFIX}${workspaceId}`)
    return val ? Number(val) : null
  } catch { return null }
}

export function setLastSyncTime(workspaceId: string, time: number) {
  try { localStorage.setItem(`${SYNC_PREFIX}${workspaceId}`, String(time)) }
  catch { /* ignore */ }
}
