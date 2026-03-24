// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/renewals.ts
// Renewal management for Influencers Ops subdomain.
// Extracted from app/api/influencers/renewals/route.ts.
// ═══════════════════════════════════════════════════════════════════════

import { createAdminClient } from '@/lib/supabase/admin'
import type { InfluencerRenewal } from '@/lib/types/app-database'

const SELECT = 'id, influencer_id, workspace_id, renewal_number, start_date, end_date, fee_type, monthly_fee, commission_pct, notes, is_current, created_at, updated_at'

export async function listRenewals(influencerId: string, workspaceId: string) {
  const { data, error } = await createAdminClient()
    .from('influencer_renewals')
    .select(SELECT)
    .eq('influencer_id', influencerId)
    .eq('workspace_id', workspaceId)
    .order('renewal_number')
  if (error) throw new Error(error.message)
  return (data ?? []) as unknown as InfluencerRenewal[]
}

export type CreateRenewalInput = {
  influencer_id: string
  workspace_id: string
  start_date: string
  end_date?: string | null
  fee_type?: string
  monthly_fee?: number
  commission_pct?: number
  notes?: string | null
}

export async function createRenewal(input: CreateRenewalInput) {
  const db = createAdminClient()

  // Mark all existing as not current
  await db
    .from('influencer_renewals')
    .update({ is_current: false })
    .eq('influencer_id', input.influencer_id)
    .eq('workspace_id', input.workspace_id)

  // Count existing
  const { data: existing } = await db
    .from('influencer_renewals')
    .select('id')
    .eq('influencer_id', input.influencer_id)
    .eq('workspace_id', input.workspace_id)

  const { data, error } = await db
    .from('influencer_renewals')
    .insert({
      influencer_id: input.influencer_id,
      workspace_id: input.workspace_id,
      renewal_number: (existing?.length || 0) + 1,
      start_date: input.start_date,
      end_date: input.end_date || null,
      fee_type: input.fee_type || 'fixed',
      monthly_fee: input.monthly_fee || 0,
      commission_pct: input.commission_pct || 0,
      notes: input.notes || null,
      is_current: true,
    })
    .select(SELECT)
    .single()

  if (error) throw new Error(error.message)
  return data as unknown as InfluencerRenewal
}

export async function updateRenewal(id: string, workspaceId: string, updates: Partial<InfluencerRenewal>) {
  const { data, error } = await createAdminClient()
    .from('influencer_renewals')
    .update(updates)
    .eq('id', id)
    .eq('workspace_id', workspaceId)
    .select(SELECT)
    .single()
  if (error) throw new Error(error.message)
  return data as unknown as InfluencerRenewal
}
