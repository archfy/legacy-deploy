// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/sequences.ts
// Sequence management for Influencers Ops subdomain.
// Extracted from app/api/influencers/sequences/route.ts.
// ═══════════════════════════════════════════════════════════════════════

import { createAdminClient } from '@/lib/supabase/admin'
import type { InfluencerSequence } from '@/lib/types/app-database'

const SELECT = 'id, influencer_id, workspace_id, sequence_number, scheduled_date, content_type, description, status, published_at, cost, created_at, updated_at'

export type SeqStatus = 'pending' | 'published' | 'delayed'

export async function listSequences(influencerId: string, workspaceId: string) {
  const { data, error } = await createAdminClient()
    .from('influencer_sequences')
    .select(SELECT)
    .eq('influencer_id', influencerId)
    .eq('workspace_id', workspaceId)
    .order('sequence_number')
  if (error) throw new Error(error.message)
  return (data ?? []) as unknown as InfluencerSequence[]
}

export type SequenceInput = {
  scheduled_date?: string
  content_type?: string | null
  description?: string | null
  status?: string
  published_at?: string | null
  cost?: number
}

/**
 * Batch replace: delete all existing sequences for the influencer, insert new ones.
 */
export async function replaceSequences(influencerId: string, workspaceId: string, sequences: SequenceInput[]) {
  const db = createAdminClient()

  await db
    .from('influencer_sequences')
    .delete()
    .eq('influencer_id', influencerId)
    .eq('workspace_id', workspaceId)

  const toInsert = sequences
    .map((seq, i) => ({
      influencer_id: influencerId,
      workspace_id: workspaceId,
      sequence_number: i + 1,
      scheduled_date: seq.scheduled_date,
      content_type: seq.content_type || null,
      description: seq.description || null,
      status: seq.status || 'pending',
      published_at: seq.published_at || null,
      cost: Number(seq.cost) || 0,
    }))
    .filter(seq => seq.scheduled_date)

  if (toInsert.length === 0) return []

  const { data, error } = await db
    .from('influencer_sequences')
    .insert(toInsert)
    .select(SELECT)
  if (error) throw new Error(error.message)
  return (data ?? []) as unknown as InfluencerSequence[]
}

export async function updateSequence(id: string, workspaceId: string, updates: Partial<InfluencerSequence>) {
  const { data, error } = await createAdminClient()
    .from('influencer_sequences')
    .update(updates)
    .eq('id', id)
    .eq('workspace_id', workspaceId)
    .select(SELECT)
    .single()
  if (error) throw new Error(error.message)
  return data as unknown as InfluencerSequence
}
