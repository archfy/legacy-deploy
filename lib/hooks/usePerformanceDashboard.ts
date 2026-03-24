'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { type Period, resolvePeriod, resolveComparison, todayStr, nowMs, getBrazilNow } from '@/lib/performance/periods'
import { type DerivedMetrics, type Integration, EMPTY_RAW, deriveMetrics } from '@/lib/performance/dashboard'
import { type Goals, computeProjections, getPace as getPaceCore, getPaceInverted as getPaceInvertedCore } from '@/lib/performance/goals'
import { generateInsights } from '@/lib/performance/insights'
import { fmtCurrency, fmtNumber, fmtCompact } from '@/lib/performance/format'
import { type PerformanceStatus, resolvePerformanceState } from '@/lib/performance/state'
import { cacheGoalsLocally, readGoalsCacheLocally, getLastSyncTime, setLastSyncTime } from '@/lib/performance/persistence'
import { createRefreshState, markFetched, markSynced, computeStale, shouldAutoSyncGa4 } from '@/lib/performance/runtime'
import { snapshotLoadPerformanceDashboard, snapshotSyncGa4 } from '@/lib/performance/flows'
import { type MutationState, createMutationState, startMutation, succeedMutation, failMutation, rollbackMutation, canSubmit } from '@/lib/performance/mutation-state'
import { saveGoalsMutation } from '@/lib/performance/mutations'
import { PERF_MUTATION_EVENTS } from '@/lib/performance/observability'
import { logPerformance } from '@/lib/performance/observability'

type MetricsExtra = string | number | boolean | null | undefined

export function usePerformanceDashboard(opts: {
  workspaceId: string; currentDay: number; daysInMonth: number; currentMonthLabel: string
}) {
  const { workspaceId, currentDay, daysInMonth } = opts

  // ── Period state (local, not persisted) ────────────────────────────
  const [period, setPeriod] = useState<Period>('mes_atual')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [appliedFrom, setAppliedFrom] = useState('')
  const [appliedTo, setAppliedTo] = useState('')

  // ── Data state ─────────────────────────────────────────────────────
  const [current, setCurrent] = useState<DerivedMetrics>(() => deriveMetrics(EMPTY_RAW))
  const [previous, setPrevious] = useState<DerivedMetrics>(() => deriveMetrics(EMPTY_RAW))
  const [mtdMetrics, setMtdMetrics] = useState<DerivedMetrics>(() => deriveMetrics(EMPTY_RAW))
  const [integrations, setIntegrations] = useState<Integration[]>([])
  const [goals, setGoals] = useState<Goals>(null)
  const [planGoals, setPlanGoals] = useState<Goals>(null)

  // ── Formal state model (derived below, after data state) ────────────
  const [fetchError, setFetchError] = useState(false)

  // ── Runtime ────────────────────────────────────────────────────────
  const [refreshState, setRefreshState] = useState(createRefreshState)
  const ga4SyncedRef = useRef(false)
  const fetchIdRef = useRef(0)

  // ── UI state ───────────────────────────────────────────────────────
  const [showSyncModal, setShowSyncModal] = useState(false)
  const [showGoalsModal, setShowGoalsModal] = useState(false)
  const [showInsights, setShowInsights] = useState(false)
  const [ga4SyncLabel, setGa4SyncLabel] = useState<string | null>(null)

  const brNowInit = getBrazilNow()
  const goalsYear = brNowInit.getUTCFullYear()
  const goalsMonth = brNowInit.getUTCMonth() + 1

  // ── Load goals from API (DB truth), fallback to cache ──────────────
  useEffect(() => {
    let cancelled = false
    // 1. Show cache immediately (transient fallback)
    const cached = readGoalsCacheLocally(workspaceId, goalsYear, goalsMonth)
    if (cached && !goals) setGoals(cached)

    // 2. Fetch from API (DB truth)
    fetch(`/api/performance/goals?workspace_id=${workspaceId}`)
      .then(r => r.json())
      .then(data => {
        if (cancelled) return
        if (data.goals) {
          const g = { ...data.goals, days_in_month: daysInMonth, current_day: currentDay }
          setGoals(g)
          cacheGoalsLocally(workspaceId, goalsYear, goalsMonth, g)
        }
      })
      .catch(() => { /* cache remains as fallback */ })

    // 3. Stale detection from persistence
    const lastSync = getLastSyncTime(workspaceId)
    const stale = computeStale(lastSync)
    setRefreshState(prev => ({ ...prev, lastSyncAt: lastSync, isStale: stale }))

    return () => { cancelled = true }
  }, [workspaceId, goalsYear, goalsMonth, daysInMonth, currentDay]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Fetch metrics ──────────────────────────────────────────────────
  const fetchMetrics = useCallback(async () => {
    const id = ++fetchIdRef.current
    setFetchError(false)
    const range = resolvePeriod(period, appliedFrom, appliedTo)
    const compRange = resolveComparison(period, range)
    const headers = { 'Content-Type': 'application/json' }
    const body = (r: { date_from: string; date_to: string }, extra?: Record<string, MetricsExtra>) => JSON.stringify({ workspace_id: workspaceId, ...r, ...extra })
    try {
      const isMtd = period === 'mes_atual'
      const today = todayStr()
      const mtdRange = { date_from: today.slice(0, 7) + '-01', date_to: today }
      const fetches: Promise<Response>[] = [
        fetch('/api/performance/metrics', { method: 'POST', headers, body: body(range, { include_goals: true }) }),
        fetch('/api/performance/metrics', { method: 'POST', headers, body: body(compRange) }),
      ]
      if (!isMtd) fetches.push(fetch('/api/performance/metrics', { method: 'POST', headers, body: body(mtdRange) }))
      const responses = await Promise.all(fetches)
      const results = await Promise.all(responses.map(r => r.json()))
      if (id !== fetchIdRef.current) return
      setCurrent(deriveMetrics(results[0].metrics ?? EMPTY_RAW))
      setPrevious(deriveMetrics(results[1].metrics ?? EMPTY_RAW))
      setMtdMetrics(deriveMetrics((isMtd ? results[0] : results[2]).metrics ?? EMPTY_RAW))
      setIntegrations(results[0].integrations ?? [])
      if (results[0].goals) setPlanGoals(results[0].goals)
      setRefreshState(prev => markFetched(prev))
    } catch {
      if (id === fetchIdRef.current) setFetchError(true)
    }
  }, [workspaceId, period, appliedFrom, appliedTo])

  useEffect(() => { fetchMetrics() }, [fetchMetrics])

  // ── Resolve formal state ───────────────────────────────────────────
  const hasData = current.receita_faturada > 0 || current.orders_captados > 0 || current.investimento_total > 0
  const hasIntegration = integrations.length > 0

  // ── Resolve formal state (derived, not effect) ─────────────────────
  const isLoading = !hasData && !fetchError && fetchIdRef.current <= 1
  const resolved = resolvePerformanceState({ loading: isLoading, hasData, hasIntegration, fetchError, isStale: refreshState.isStale })
  const status: PerformanceStatus = { ...resolved, lastFetchAt: refreshState.lastFetchAt, staleAt: refreshState.isStale ? Date.now() : null }

  // ── Auto-sync GA4 ─────────────────────────────────────────────────
  useEffect(() => {
    if (ga4SyncedRef.current || integrations.length === 0) return
    const ga4Int = integrations.find(i => i.has_ga4)
    if (!ga4Int) return
    if (!shouldAutoSyncGa4(ga4Int.last_ga4_sync)) {
      if (ga4Int.last_ga4_sync) setGa4SyncLabel(`GA4: ${ga4Int.last_ga4_sync}`)
      return
    }
    ga4SyncedRef.current = true
    fetch('/api/integrations/ga4/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ workspace_id: workspaceId }) })
      .then(res => { if (res.ok) { const now = new Date(); setGa4SyncLabel(`GA4 atualizado ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`); fetchMetrics() } })
      .catch(() => {})
  }, [integrations, workspaceId, fetchMetrics])

  // ── Projections & pace ─────────────────────────────────────────────
  const proj = computeProjections(goals, mtdMetrics.receita_faturada, mtdMetrics.investimento_total, currentDay, daysInMonth)
  const paceMetrics = period === 'mes_atual' ? current : mtdMetrics
  function getPace(val: number, goal: number, isAccum: boolean) { return goals ? getPaceCore(val, goal, isAccum, currentDay, daysInMonth) : null }
  function getPaceInverted(val: number, goal: number) { return goals ? getPaceInvertedCore(val, goal) : null }
  const insights = generateInsights(paceMetrics, goals)

  const brNow = getBrazilNow()
  const prevMonthDate = new Date(Date.UTC(brNow.getUTCFullYear(), brNow.getUTCMonth() - 1, 1))
  const prevMonthLabel = prevMonthDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

  // ── Save goals (mutation-state governed, rollback on failure) ────────
  const [goalsMutation, setGoalsMutation] = useState<MutationState<Goals>>(createMutationState)
  const prevGoalsRef = useRef<Goals>(null)
  const goalsPersistError = goalsMutation.phase === 'failed' || goalsMutation.phase === 'retryable_failure' || goalsMutation.phase === 'rolled_back'

  async function persistGoals(g: Goals) {
    if (!canSubmit(goalsMutation)) {
      logPerformance(PERF_MUTATION_EVENTS.GOAL_SAVE_BLOCKED, { workspace_id: workspaceId })
      return
    }

    const opId = `perf:goals:${workspaceId}:${Date.now().toString(36)}`
    setGoalsMutation(prev => startMutation(prev, opId))
    logPerformance(PERF_MUTATION_EVENTS.GOAL_SAVE_STARTED, { workspace_id: workspaceId })

    // Optimistic update
    prevGoalsRef.current = goals
    setGoals(g)
    cacheGoalsLocally(workspaceId, goalsYear, goalsMonth, g)
    setShowGoalsModal(false)

    const result = await saveGoalsMutation({ workspaceId, goals: g, year: goalsYear, month: goalsMonth })

    if (result.ok) {
      setGoalsMutation(prev => succeedMutation(prev, result))
      if (result.idempotent_replay) {
        logPerformance(PERF_MUTATION_EVENTS.GOAL_SAVE_REPLAYED, { workspace_id: workspaceId })
      } else {
        logPerformance(PERF_MUTATION_EVENTS.GOAL_SAVE_SUCCEEDED, { workspace_id: workspaceId })
      }
    } else {
      // Rollback: restore previous goals
      setGoals(prevGoalsRef.current)
      try { localStorage.removeItem(`bl_goals_cache_${workspaceId}_${goalsYear}_${goalsMonth}`) } catch {}
      if (prevGoalsRef.current) cacheGoalsLocally(workspaceId, goalsYear, goalsMonth, prevGoalsRef.current)
      setGoalsMutation(prev => {
        const failed = failMutation(prev, result)
        return rollbackMutation(failed)
      })
      logPerformance(PERF_MUTATION_EVENTS.GOAL_SAVE_FAILED, { workspace_id: workspaceId, message: result.ok === false ? result.message : '' })
      logPerformance(PERF_MUTATION_EVENTS.GOAL_SAVE_ROLLED_BACK, { workspace_id: workspaceId })
    }
  }

  function onSyncComplete() {
    setLastSyncTime(workspaceId, nowMs())
    setRefreshState(prev => markSynced(prev))
    fetchMetrics()
  }

  // Override status when goals persist failed (surface should show banner)
  const finalStatus: PerformanceStatus = goalsPersistError
    ? { state: status.state === 'ready' ? 'stale' : status.state, reason: 'goals_persist_failed', lastFetchAt: status.lastFetchAt, staleAt: Date.now() }
    : status

  // ── Flow snapshots (real dependency gating) ─────────────────────────
  const dashboardFlow = snapshotLoadPerformanceDashboard({ integrations, fetchFailed: fetchError })
  const ga4Flow = snapshotSyncGa4({ integrations, alreadySynced: ga4SyncedRef.current })

  const flows = { dashboard: dashboardFlow, ga4: ga4Flow }

  return {
    period, setPeriod, customFrom, setCustomFrom, customTo, setCustomTo, appliedFrom, appliedTo,
    applyCustomRange: () => { setAppliedFrom(customFrom); setAppliedTo(customTo) },
    loading: finalStatus.state === 'loading' || finalStatus.state === 'idle',
    current, previous, mtdMetrics, integrations, goals, planGoals,
    showSyncModal, setShowSyncModal, showGoalsModal, setShowGoalsModal,
    isStale: finalStatus.state === 'stale', showInsights, setShowInsights, ga4SyncLabel,
    status: finalStatus, goalsPersistError, goalsMutation,
    flows, // flow snapshots for surface gating
    proj, paceMetrics, getPace, getPaceInverted, insights, prevMonthLabel,
    revenueGoal: goals?.meta_receita ?? 0, investmentGoal: goals?.meta_investimento ?? 0,
    saveGoals: persistGoals, onSyncComplete, fetchMetrics,
    fmtCurrency, fmtNumber, fmtCompact,
    workspaceId, currentDay, daysInMonth,
  }
}
