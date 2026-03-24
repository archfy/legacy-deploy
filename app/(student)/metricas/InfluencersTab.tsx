'use client'

import { useInfluencersOps, type Performance } from '@/lib/hooks/useInfluencersOps'
import type { ViewType } from '@/lib/influencers/formats'
import type { SeqForm } from './influencers-utils'
import { INITIAL_FORM, makeEmptySeq, getCurrentMonth } from './influencers-utils'
import { InfluencersToolbar } from '@/components/influencers/InfluencersToolbar'
import { InfluencersConsolidatedKpis } from '@/components/influencers/InfluencersConsolidatedView'
import { InfluencersTierKpis, InfluencersTierTable } from '@/components/influencers/InfluencersTierView'
import { InfluencersRankingView } from '@/components/influencers/InfluencersRankingView'
import { InfluencerFormModal } from '@/components/influencers/forms/InfluencerFormModal'
import { InfluencerRenewalModal } from '@/components/influencers/InfluencerRenewalModal'
import { logInfluencer } from '@/lib/influencers/observability'
import { DegradationBanner, INF_GA4_LABELS, INF_COUPON_LABELS, INF_ORDERS_LABELS } from '@/components/shared/DegradationBanner'
import { saveInfluencerMutation, saveSequencesMutation, saveRenewalMutation } from '@/lib/influencers/mutations'
import { triggerSyncMutation } from '@/lib/performance/mutations'
import { startMutation, succeedMutation, failMutation } from '@/lib/influencers/mutation-state'

export default function InfluencersTab({ workspaceId, yampiConnected = true, hasGa4 = false, initialView = 'consolidado' }: { workspaceId: string; yampiConnected?: boolean; hasGa4?: boolean; initialView?: ViewType }) {
  const d = useInfluencersOps({ workspaceId, yampiConnected, hasGa4Integration: hasGa4, initialView })

  // ── CRUD Handlers ──
  function openAddModal() {
    d.setEditingId(null); d.setForm(INITIAL_FORM); d.setCouponPreview(null); d.setModalStep(1); d.setShowModal(true)
    logInfluencer('influencer_form_opened', { workspace_id: workspaceId })
  }

  function openEditModal(inf: Performance) {
    d.setEditingId(inf.id)
    const totalSeqs = inf.total_sequences || inf.sequences.length || 3
    const fee = inf.monthly_fee || 0
    const costPer = totalSeqs > 0 ? fee / totalSeqs : 0
    const seqs: SeqForm[] = Array.from({ length: totalSeqs }, (_, i) => {
      const seq = inf.sequences.find(s => s.sequence_number === i + 1)
      return seq ? { scheduled_date: seq.scheduled_date?.slice(0, 10) ?? '', content_type: seq.content_type ?? '', description: seq.description ?? '', status: (seq.status as SeqForm['status']) ?? 'pending', published_at: seq.published_at?.slice(0, 10) ?? '', cost: Number(seq.cost) || costPer } : { ...makeEmptySeq(), cost: costPer }
    })
    d.setForm({ name: inf.name, instagram: inf.instagram ?? '', tier: inf.tier as 'macro' | 'micro', niche: inf.niche ?? '', followers: inf.followers_count ? String(inf.followers_count) : '', coupon: inf.coupon_code, startDate: inf.start_date?.slice(0, 10) ?? '', endDate: inf.end_date?.slice(0, 10) ?? '', feeType: inf.fee_type as SeqForm['status'] extends string ? typeof inf.fee_type extends string ? 'fixed' : 'fixed' : 'fixed', monthlyFee: fee > 0 ? fee.toFixed(2).replace('.', ',') : '', commission: inf.commission_pct > 0 ? String(inf.commission_pct) : '', notes: inf.notes ?? '', isActive: inf.is_active, totalSequences: totalSeqs, sequences: seqs, contractMode: 'month', contractMonth: getCurrentMonth(), contractDuration: 1, createCouponYampi: false, discountType: 'percent', discountValue: '', maxUses: '', utmUrl: inf.utm_url ?? '', utmSource: inf.utm_source ?? '', utmMedium: inf.utm_medium ?? 'influencer', utmCampaign: inf.utm_campaign ?? '' })
    d.setModalStep(1); d.setShowModal(true)
  }

  async function handleSave() {
    if (!d.canSave) { d.showToast('Operação em andamento…'); return }
    if (!d.form.name || !d.form.coupon) { d.showToast('Nome e cupom são obrigatórios'); return }

    const opId = `inf:save:${Date.now().toString(36)}`
    d.setSaveMutation(prev => startMutation(prev, opId))
    d.setSaving(true)

    const body = { workspace_id: workspaceId, name: d.form.name, instagram: d.form.instagram || null, coupon_code: d.form.coupon, fee_type: d.form.feeType, monthly_fee: parseFloat(d.form.monthlyFee.replace(/\./g, '').replace(',', '.')) || 0, commission_pct: parseFloat(d.form.commission) || 0, start_date: d.form.startDate || null, end_date: d.form.endDate || null, notes: d.form.notes || null, is_active: d.form.isActive, tier: d.form.tier, niche: d.form.niche || null, followers_count: parseInt(d.form.followers) || null, total_sequences: d.form.totalSequences, utm_source: d.form.utmSource || null, utm_medium: d.form.utmMedium || 'influencer', utm_campaign: d.form.utmCampaign || null, ...(d.editingId ? { id: d.editingId } : {}) }

    const result = await saveInfluencerMutation({ workspaceId, body, editingId: d.editingId })

    if (!result.ok) {
      d.setSaveMutation(prev => failMutation(prev, result))
      d.showToast(result.message || 'Erro ao salvar')
      d.setSaving(false)
      return
    }

    // Save sequences if influencer was created/updated
    const infId = d.editingId || (result.data as Record<string, unknown>)?.influencer && ((result.data as Record<string, unknown>).influencer as Record<string, unknown>)?.id as string
    if (infId) {
      const seqsToSave = d.form.sequences.filter(s => s.scheduled_date)
      if (seqsToSave.length > 0) {
        await saveSequencesMutation({ workspaceId, influencerId: String(infId), sequences: seqsToSave })
      }
    }

    d.setSaveMutation(prev => succeedMutation(prev, result))
    logInfluencer('influencer_form_submitted', { workspace_id: workspaceId, data: { id: infId, operation_id: result.operation_id, replay: result.idempotent_replay } })
    d.showToast(result.idempotent_replay ? 'Já salvo anteriormente' : (d.editingId ? 'Atualizado!' : 'Cadastrado!'))
    d.setShowModal(false); d.fetchPerformance()
    d.setSaving(false)
  }

  async function handleToggleActive(inf: Performance) {
    const result = await saveInfluencerMutation({ workspaceId, body: { id: inf.id, workspace_id: workspaceId, is_active: !inf.is_active }, editingId: inf.id })
    if (!result.ok) { d.showToast(result.message || 'Erro ao alternar status'); return }
    d.fetchPerformance()
  }

  function openRenewalModal(inf: Performance) {
    d.setRenewTarget(inf); d.setRenewForm({ startDate: '', endDate: '', monthlyFee: '', commission: '', feeType: 'fixed', contractMode: 'month', contractMonth: '', contractDuration: 1 }); d.setShowRenewalModal(true)
  }

  async function handleRenewalSave() {
    if (!d.renewTarget) return; d.setRenewSaving(true)

    const result = await saveRenewalMutation({
      workspaceId,
      body: { influencer_id: d.renewTarget.id, start_date: d.renewForm.startDate, end_date: d.renewForm.endDate || null, fee_type: d.renewForm.feeType, monthly_fee: parseFloat(d.renewForm.monthlyFee) || 0, commission_pct: parseFloat(d.renewForm.commission) || 0 },
      isUpdate: false,
    })

    if (result.ok) {
      d.showToast(result.idempotent_replay ? 'Renovação já registrada' : 'Renovação criada!')
      d.setShowRenewalModal(false); d.fetchPerformance()
    } else {
      d.showToast(result.message || 'Erro ao renovar')
    }
    d.setRenewSaving(false)
  }

  async function handleYampiSync() {
    if (!d.flows.performance.canProceed) { d.showToast('Sincronização indisponível no momento'); return }
    d.setSyncing(true); d.setSyncMsg(null)

    const result = await triggerSyncMutation({ workspaceId, provider: 'yampi' })

    if (result.ok) {
      const data = result.data as Record<string, unknown> | undefined
      d.setSyncMsg(`${data?.total_orders ?? 0} pedidos sincronizados`)
      d.fetchPerformance()
    } else {
      d.setSyncMsg(result.message || 'Erro')
    }
    setTimeout(() => d.setSyncMsg(null), 4000)
    d.setSyncing(false)
  }

  async function previewCoupon(code: string) {
    if (!d.flows.orders.canProceed) { d.setCouponPreview(null); return }
    if (!code.trim()) { d.setCouponPreview(null); return }
    d.setPreviewLoading(true)
    try { const res = await fetch(`/api/influencers/preview?workspace_id=${workspaceId}&coupon_code=${encodeURIComponent(code.toUpperCase())}`); const json = await res.json(); d.setCouponPreview({ orders: json.orders || 0, revenue: json.revenue || 0 }) } catch { d.setCouponPreview(null) }
    d.setPreviewLoading(false)
  }

  // ── Render ──
  return (
    <div className="space-y-6">
      <InfluencersToolbar
        view={d.view} changeView={d.changeView} period={d.period} setPeriod={d.setPeriod} PERIODS={d.PERIODS}
        customFrom={d.customFrom} setCustomFrom={d.setCustomFrom} customTo={d.customTo} setCustomTo={d.setCustomTo} applyCustomRange={d.applyCustomRange}
        onAdd={openAddModal} syncing={d.syncing} onSync={handleYampiSync} syncMsg={d.syncMsg}
        yampiConnected={d.yampiConnected} yampiDismissed={d.yampiDismissed} setYampiDismissed={d.setYampiDismissed}
      />

      {d.toast && <div className="fixed bottom-6 right-6 z-50 bg-brand-gold text-bg-base px-4 py-2 rounded-lg text-sm font-medium shadow-lg">{d.toast}</div>}

      {/* Flow-based degradation banners — per provider */}
      <DegradationBanner flow={d.flows.coupon} labels={INF_COUPON_LABELS} />
      <DegradationBanner flow={d.flows.orders} labels={INF_ORDERS_LABELS} />
      <DegradationBanner flow={d.flows.ga4} labels={INF_GA4_LABELS} />

      {/* Consolidado */}
      {d.view === 'consolidado' && <InfluencersConsolidatedKpis macroStats={d.macroStats} microStats={d.microStats} loading={d.loading} />}

      {/* Macro/Micro */}
      {(d.view === 'macro' || d.view === 'micro') && (
        <>
          <InfluencersTierKpis stats={d.tierViewStats} active={d.tierViewActive} view={d.view} />
          <InfluencersTierTable data={d.tierViewData} yampiConnected={d.yampiConnected} onEdit={(inf) => openEditModal(inf as Performance)} onRenewal={(inf) => openRenewalModal(inf as Performance)} onToggle={(inf) => handleToggleActive(inf as Performance)} ga4Data={d.ga4Data} />
        </>
      )}

      {/* Ranking */}
      {d.view === 'ranking' && !d.loading && <InfluencersRankingView ranked={d.ranked} yampiConnected={d.yampiConnected} />}

      {/* Form Modal */}
      {d.showModal && <InfluencerFormModal editingId={d.editingId} form={d.form} setForm={d.setForm} modalStep={d.modalStep} setModalStep={d.setModalStep} saving={d.saving} couponPreview={d.couponPreview} setCouponPreview={d.setCouponPreview} previewLoading={d.previewLoading} showFixedFee={d.showFixedFee} showCommission={d.showCommission} costMatch={d.costMatch} seqTotal={d.seqTotal} feeTotal={d.feeTotal} onClose={() => d.setShowModal(false)} onSave={handleSave} onPreviewCoupon={previewCoupon} showToast={d.showToast} />}

      {/* Renewal Modal */}
      {d.showRenewalModal && d.renewTarget && <InfluencerRenewalModal target={d.renewTarget} form={d.renewForm} setForm={d.setRenewForm} saving={d.renewSaving} onClose={() => d.setShowRenewalModal(false)} onSave={handleRenewalSave} />}
    </div>
  )
}
