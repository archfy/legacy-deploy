// ============================================================
// Influencers Tab — re-export shim
// Logic has been extracted to lib/influencers/* and lib/performance/*.
// This file exists for backward compatibility with existing imports.
// ============================================================

// Periods — from canonical source
export { resolvePeriod, PERIODS_INFLUENCERS as PERIODS, type Period } from '@/lib/performance/periods'

// Tiers — import locally so types are usable in this file, then re-export
import type { Tier as _Tier, FeeType as _FeeType, ContentType as _ContentType } from '@/lib/influencers/tiers'
export type Tier = _Tier
export type FeeType = _FeeType
export type ContentType = _ContentType
export { FEE_TYPES, NICHES, CONTENT_TYPES } from '@/lib/influencers/tiers'

// Formats
export { type ViewType, VIEWS, buildUtmFullUrl, lastDayOfMonth, getCurrentMonth, fmtBRL, fmtNum, fmtDateBR } from '@/lib/influencers/formats'

// Ranking
export { type RankedInfluencer } from '@/lib/influencers/ranking'

// Performance types
export { type InfluencerPerformance as Performance } from '@/lib/influencers/performance'

// Sequences — import locally so SeqStatus is usable in SeqForm
import type { SeqStatus as _SeqStatus } from '@/lib/influencers/sequences'
export type SeqStatus = _SeqStatus

// Sequence shape used by UI components
export type Sequence = { sequence_number: number; status: string; content_type?: string; scheduled_date?: string; description?: string; cost?: number }

// Local UI-only types (kept here)
export type ModalStep = 1 | 2 | 3 | 4
export type ContractMode = 'month' | 'months' | 'custom'

export type SeqForm = { scheduled_date: string; content_type: string; description: string; status: _SeqStatus; published_at: string; cost: number }

export type FormState = {
  name: string; instagram: string; tier: _Tier; niche: string; followers: string
  coupon: string; startDate: string; endDate: string; feeType: _FeeType
  monthlyFee: string; commission: string; notes: string; isActive: boolean
  totalSequences: number; sequences: SeqForm[]
  contractMode: ContractMode; contractMonth: string; contractDuration: number
  createCouponYampi: boolean; discountType: 'percent' | 'value'; discountValue: string; maxUses: string
  utmUrl: string; utmSource: string; utmMedium: string; utmCampaign: string
}

export function makeEmptySeq(): SeqForm {
  return { scheduled_date: '', content_type: '', description: '', status: 'pending', published_at: '', cost: 0 }
}

export const INITIAL_FORM: FormState = {
  name: '', instagram: '', tier: 'micro', niche: '', followers: '',
  coupon: '', startDate: '', endDate: '', feeType: 'fixed',
  monthlyFee: '', commission: '', notes: '', isActive: true,
  totalSequences: 3, sequences: [makeEmptySeq(), makeEmptySeq(), makeEmptySeq()],
  contractMode: 'month', contractMonth: '', contractDuration: 1,
  createCouponYampi: false, discountType: 'percent', discountValue: '', maxUses: '',
  utmUrl: '', utmSource: '', utmMedium: 'influencer', utmCampaign: '',
}

// Adapter — getRange matches old signature
import { resolvePeriod, type Period as P } from '@/lib/performance/periods'

export function getRange(p: P | string, cFrom?: string, cTo?: string) {
  return resolvePeriod(p as P, cFrom, cTo)
}
