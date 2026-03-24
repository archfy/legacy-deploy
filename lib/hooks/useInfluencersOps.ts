'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import { type Period, resolvePeriod, PERIODS_INFLUENCERS as PERIODS } from '@/lib/performance/periods'
import { type ViewType } from '@/lib/influencers/formats'
import { filterByTier, computeTierStats } from '@/lib/influencers/tiers'
import type { InfluencerPerformance } from '@/lib/influencers/performance'
import type { FormState, ModalStep, FeeType, ContractMode } from '@/app/(student)/metricas/influencers-utils'
import { INITIAL_FORM } from '@/app/(student)/metricas/influencers-utils'
import { logInfluencer } from '@/lib/influencers/observability'
import { type InfluencerStatus, resolveInfluencerState } from '@/lib/influencers/state'
import { loadViewPreference, saveViewPreference, isYampiDismissed as loadYampiDismissed, setYampiDismissed as persistYampiDismissed } from '@/lib/influencers/persistence'
import { createInfRefreshState, markFetched, markGa4Fetched } from '@/lib/influencers/runtime'
import { snapshotLoadInfluencerPerformance, snapshotFetchGa4Attribution, snapshotCreateCoupon, snapshotPreviewOrders } from '@/lib/influencers/flows'
import { type MutationState, createMutationState, canSubmit } from '@/lib/influencers/mutation-state'

export type Performance = InfluencerPerformance & {
  total_sequences?: number
  sequences: { id?: string; sequence_number: number; scheduled_date: string; content_type: string; description: string; status: string; published_at: string; cost?: number }[]
  renewals: { id?: string; renewal_number: number; start_date: string; end_date: string | null; fee_type: string; monthly_fee: number; commission_pct: number; notes: string | null; is_current: boolean }[]
}

export function useInfluencersOps(opts: { workspaceId: string; yampiConnected?: boolean; hasGa4Integration?: boolean; initialView?: ViewType }) {
  const { workspaceId, yampiConnected = true, hasGa4Integration = false, initialView = 'consolidado' } = opts

  // ── SearchParams: read ONCE on mount, then local state governs ─────
  const searchParams = useSearchParams()
  const urlViewOnMount = (() => {
    const q = searchParams.get('view')
    return q && ['consolidado', 'macro', 'micro', 'ranking'].includes(q) ? q as ViewType : null
  })()

  // ── View state: priority = URL on mount > persisted preference > prop default
  const [view, setViewInternal] = useState<ViewType>(() => {
    if (urlViewOnMount) return urlViewOnMount
    const persisted = loadViewPreference(workspaceId)
    if (persisted) return persisted
    return initialView
  })
  const [period, setPeriod] = useState<Period>('30d')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [appliedFrom, setAppliedFrom] = useState('')
  const [appliedTo, setAppliedTo] = useState('')
  const [data, setData] = useState<Performance[]>([])

  // ── Formal state model (derived, not useState) ─────────────────────
  const [fetchError, setFetchError] = useState(false)
  const [refreshState, setRefreshState] = useState(createInfRefreshState)

  // ── Modal state ────────────────────────────────────────────────────
  const [showModal, setShowModal] = useState(false)
  const [modalStep, setModalStep] = useState<ModalStep>(1)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(INITIAL_FORM)
  const [couponPreview, setCouponPreview] = useState<{ orders: number; revenue: number } | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveMutation, setSaveMutation] = useState<MutationState>(createMutationState)
  const [ga4LastFailed, setGa4LastFailed] = useState(false)
  const [yampiLastFailed, setYampiLastFailed] = useState(false)

  // ── Renewal modal ──────────────────────────────────────────────────
  const [showRenewalModal, setShowRenewalModal] = useState(false)
  const [renewTarget, setRenewTarget] = useState<Performance | null>(null)
  const [renewForm, setRenewForm] = useState({ startDate: '', endDate: '', monthlyFee: '', commission: '', feeType: 'fixed' as FeeType, contractMode: 'month' as ContractMode, contractMonth: '', contractDuration: 1 })
  const [renewSaving, setRenewSaving] = useState(false)

  // ── Seq popover ────────────────────────────────────────────────────
  const [seqPopoverId, setSeqPopoverId] = useState<string | null>(null)

  // ── Sync ───────────────────────────────────────────────────────────
  const [yampiDismissed, setYampiDismissedLocal] = useState(() => loadYampiDismissed(workspaceId))
  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState<string | null>(null)

  // ── GA4 attribution ────────────────────────────────────────────────
  const [ga4Data, setGa4Data] = useState<Map<string, { sessions: number; conversions: number; conversion_rate: number }>>(new Map())

  // ── View change: persist + update URL (URL is mirror, not truth) ───
  function changeView(v: ViewType) {
    setViewInternal(v)
    saveViewPreference(workspaceId, v)
    if (v === 'ranking') logInfluencer('influencer_ranking_view_opened', { workspace_id: workspaceId })
    try { window.history.replaceState(null, '', `/metricas?tab=influenciadores&view=${v}`) } catch {}
  }

  function setYampiDismissed(v: boolean) { setYampiDismissedLocal(v); persistYampiDismissed(workspaceId, v) }

  // ── Fetch performance ──────────────────────────────────────────────
  const fetchPerformance = useCallback(async () => {
    setFetchError(false)
    const range = resolvePeriod(period, appliedFrom, appliedTo)
    const includeInactive = view === 'macro' || view === 'micro'
    const compare = view === 'ranking'
    try {
      const res = await fetch(`/api/influencers/performance?workspace_id=${workspaceId}&date_from=${range.date_from}&date_to=${range.date_to}&include_inactive=${includeInactive}&compare=${compare}`)
      if (!res.ok) { setFetchError(true); return }
      const json = await res.json()
      setData(json.performance || [])
      setRefreshState(prev => markFetched(prev))
    } catch { setFetchError(true) }
  }, [workspaceId, period, appliedFrom, appliedTo, view])

  // Same pattern as usePerformanceDashboard — fetchPerformance is async, setState happens post-await
  useEffect(() => { fetchPerformance() }, [fetchPerformance]) // eslint-disable-line react-hooks/set-state-in-effect

  // ── Resolve formal state (derived, not effect) ─────────────────────
  const status: InfluencerStatus = (() => {
    const resolved = resolveInfluencerState({
      loading: refreshState.fetchCount === 0 && !fetchError,
      hasData: data.length > 0,
      yampiConnected,
      fetchError,
      ga4Available: ga4Data.size > 0 || undefined,
    })
    return { ...resolved, lastFetchAt: refreshState.lastFetchAt }
  })()

  // ── GA4 attribution (gated by flow snapshot) ────────────────────────
  useEffect(() => {
    const ga4Flow = snapshotFetchGa4Attribution({
      hasGa4Integration,
      hasUtmSources: data.some(d => d.utm_source),
      ga4LastFailed,
    })
    if (!ga4Flow.canProceed) return
    if ((view !== 'macro' && view !== 'micro') || data.length === 0) return

    const range = resolvePeriod(period, appliedFrom, appliedTo)
    fetch(`/api/influencers/ga4-attribution?workspace_id=${workspaceId}&date_from=${range.date_from}&date_to=${range.date_to}`)
      .then(r => r.json())
      .then(json => {
        if (json.ok === false) { setGa4LastFailed(true); return }
        const map = new Map<string, { sessions: number; conversions: number; conversion_rate: number }>()
        for (const a of json.attribution || []) map.set(a.influencer_id, { sessions: a.sessions, conversions: a.conversions, conversion_rate: a.conversion_rate })
        setGa4Data(map)
        setGa4LastFailed(false)
        setRefreshState(prev => markGa4Fetched(prev))
      }).catch(() => { setGa4LastFailed(true) })
  }, [data, view, workspaceId, period, appliedFrom, appliedTo, ga4LastFailed, hasGa4Integration])

  function showToast(msg: string) { setToast(msg); setTimeout(() => setToast(null), 3000) }
  function applyCustomRange() { setAppliedFrom(customFrom); setAppliedTo(customTo) }

  // ── Computed ───────────────────────────────────────────────────────
  const activeData = data.filter(d => d.is_active)
  const macros = filterByTier(activeData, 'macro')
  const micros = filterByTier(activeData, 'micro')
  const macroStats = computeTierStats(macros)
  const microStats = computeTierStats(micros)
  const ranked = [...activeData].sort((a, b) => (b.roas ?? -1) - (a.roas ?? -1))
  const tierViewData = (view === 'macro' || view === 'micro') ? filterByTier(data, view) : []
  const tierViewStats = computeTierStats(tierViewData)
  const tierViewActive = tierViewData.filter(d => d.is_active).length

  const showFixedFee = form.feeType === 'fixed' || form.feeType === 'fixed_commission'
  const showCommission = form.feeType === 'commission' || form.feeType === 'fixed_commission'
  const seqTotal = form.sequences.reduce((s, seq) => s + (seq.cost || 0), 0)
  const feeTotal = parseFloat(form.monthlyFee.replace(/\./g, '').replace(',', '.')) || 0
  const costMatch = Math.abs(seqTotal - feeTotal) < 0.02

  // ── Flow snapshots (real dependency gating) ─────────────────────────
  const performanceFlow = snapshotLoadInfluencerPerformance({ yampiConnected, fetchFailed: fetchError })
  const ga4Flow = snapshotFetchGa4Attribution({ hasGa4Integration, hasUtmSources: data.some(d => d.utm_source), ga4LastFailed })
  const couponFlow = snapshotCreateCoupon({ yampiConnected, yampiLastFailed })
  const ordersFlow = snapshotPreviewOrders({ yampiConnected })

  const flows = { performance: performanceFlow, ga4: ga4Flow, coupon: couponFlow, orders: ordersFlow }

  return {
    // View state (local truth, URL is mirror)
    view, changeView, period, setPeriod, customFrom, setCustomFrom, customTo, setCustomTo, appliedFrom, appliedTo, applyCustomRange,
    // Data
    data, loading: status.state === 'loading' || status.state === 'idle', activeData, macros, micros, macroStats, microStats, ranked, tierViewData, tierViewStats, tierViewActive,
    ga4Data, yampiConnected, yampiDismissed, setYampiDismissed,
    // Formal state model + flow snapshots
    status, flows, ga4LastFailed, yampiLastFailed, setYampiLastFailed,
    // Mutation state (GAP F3)
    saveMutation, setSaveMutation, canSave: canSubmit(saveMutation),
    // Modal state
    showModal, setShowModal, modalStep, setModalStep, editingId, setEditingId,
    form, setForm, couponPreview, setCouponPreview, previewLoading, setPreviewLoading, saving, setSaving,
    showFixedFee, showCommission, seqTotal, feeTotal, costMatch,
    // Renewal
    showRenewalModal, setShowRenewalModal, renewTarget, setRenewTarget, renewForm, setRenewForm, renewSaving, setRenewSaving,
    // Seq popover
    seqPopoverId, setSeqPopoverId,
    // Sync
    syncing, setSyncing, syncMsg, setSyncMsg,
    // Toast
    toast, showToast,
    // Actions
    fetchPerformance,
    // Refs
    searchParams, workspaceId, PERIODS,
  }
}
