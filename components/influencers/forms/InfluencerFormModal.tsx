'use client'
import { InfluencerBasicStep } from './InfluencerBasicStep'
import { InfluencerCommercialStep } from './InfluencerCommercialStep'
import { InfluencerTrackingStep } from './InfluencerTrackingStep'
import { InfluencerReviewStep } from './InfluencerReviewStep'
import { InfluencerCouponPreview } from '../InfluencerCouponPreview'
import type { FormState, ModalStep } from '@/app/(student)/metricas/influencers-utils'

const STEP_TITLES = ['Dados Básicos', 'Comercial', 'Tracking & Notas', 'Revisão']

export function InfluencerFormModal({ editingId, form, setForm, modalStep, setModalStep, saving, couponPreview, previewLoading, showFixedFee, showCommission, costMatch, seqTotal, feeTotal, onClose, onSave, onPreviewCoupon }: {
  editingId: string | null; form: FormState; setForm: (f: FormState) => void
  modalStep: ModalStep; setModalStep: (s: ModalStep) => void; saving: boolean
  couponPreview: { orders: number; revenue: number } | null; setCouponPreview?: (p: { orders: number; revenue: number } | null) => void
  previewLoading: boolean; showFixedFee: boolean; showCommission: boolean
  costMatch: boolean; seqTotal: number; feeTotal: number
  onClose: () => void; onSave: () => void; onPreviewCoupon: (code: string) => void; showToast?: (msg: string) => void
}) {
  const isLast = modalStep === 4
  const isFirst = modalStep === 1

  function next() { if (modalStep < 4) setModalStep((modalStep + 1) as ModalStep) }
  function prev() { if (modalStep > 1) setModalStep((modalStep - 1) as ModalStep) }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-bg-card border border-border-gold rounded-xl p-6 w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
        <h3 className="font-sans text-text-primary font-semibold text-lg mb-1">{editingId ? 'Editar' : 'Nova'} Influenciadora</h3>
        <p className="text-text-muted text-xs mb-4">Passo {modalStep} de 4 — {STEP_TITLES[modalStep - 1]}</p>

        {/* Step indicators */}
        <div className="flex gap-1 mb-5">
          {[1, 2, 3, 4].map(s => (
            <div key={s} className={`flex-1 h-1 rounded-full ${s <= modalStep ? 'bg-brand-gold' : 'bg-bg-hover'}`} />
          ))}
        </div>

        {/* Steps */}
        {modalStep === 1 && <InfluencerBasicStep form={form} setForm={setForm} />}
        {modalStep === 2 && (
          <>
            <InfluencerCommercialStep form={form} setForm={setForm} showFixedFee={showFixedFee} showCommission={showCommission} />
            {form.coupon && <div className="mt-3"><InfluencerCouponPreview couponCode={form.coupon} preview={couponPreview} loading={previewLoading} onPreview={onPreviewCoupon} /></div>}
          </>
        )}
        {modalStep === 3 && <InfluencerTrackingStep form={form} setForm={setForm} />}
        {modalStep === 4 && <InfluencerReviewStep form={form} seqTotal={seqTotal} feeTotal={feeTotal} costMatch={costMatch} />}

        {/* Navigation */}
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="px-4 py-2 text-sm rounded-lg border border-border text-text-secondary hover:bg-bg-hover transition-colors cursor-pointer">Cancelar</button>
          <div className="flex-1" />
          {!isFirst && <button onClick={prev} className="px-4 py-2 text-sm rounded-lg border border-border text-text-secondary hover:bg-bg-hover transition-colors cursor-pointer">Voltar</button>}
          {!isLast && <button onClick={next} className="px-4 py-2 text-sm rounded-lg bg-brand-gold text-bg-base font-semibold hover:opacity-90 transition-opacity cursor-pointer">Próximo</button>}
          {isLast && <button onClick={onSave} disabled={saving} className="px-4 py-2 text-sm rounded-lg bg-brand-gold text-bg-base font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-40">{saving ? 'Salvando...' : editingId ? 'Atualizar' : 'Cadastrar'}</button>}
        </div>
      </div>
    </div>
  )
}
