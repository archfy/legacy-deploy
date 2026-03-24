// ═══════════════════════════════════════════════════════════════════════
// lib/creators/campaign-brief.ts
// Domain logic for campaign brief management.
// Briefs define what a workspace wants from a creator campaign.
// ═══════════════════════════════════════════════════════════════════════

import * as db from './db'
import { logCreator } from './observability'
import type { CampaignBrief } from './contracts'

/**
 * List briefs for a workspace.
 */
export async function listBriefs(workspaceId: string, status?: string): Promise<{
  briefs: CampaignBrief[]
  error: string | null
}> {
  const { data, error } = await db.fetchBriefs(workspaceId, status)
  if (error) return { briefs: [], error: String(error) }
  return { briefs: (data ?? []) as CampaignBrief[], error: null }
}

/**
 * Get a single brief by id.
 */
export async function getBrief(id: string, workspaceId: string): Promise<{
  brief: CampaignBrief | null
  error: string | null
}> {
  const { data, error } = await db.fetchBriefById(id, workspaceId)
  if (error) return { brief: null, error: String(error) }
  return { brief: data as CampaignBrief, error: null }
}

/**
 * Create a new campaign brief.
 */
export async function createCampaignBrief(workspaceId: string, input: {
  name: string
  objective?: string
  target_audience?: string
  platforms?: string[]
  categories?: string[]
  tone?: string
  budget_range?: string
  must_have?: string
  nice_to_have?: string
  status?: string
}): Promise<{ brief: CampaignBrief | null; error: string | null }> {
  const { data, error } = await db.createBrief(workspaceId, input)
  if (error) return { brief: null, error: String(error) }

  logCreator('brief_created', {
    workspace_id: workspaceId,
    data: { name: input.name, status: input.status ?? 'draft' },
  })

  return { brief: data as CampaignBrief, error: null }
}

/**
 * Update an existing brief.
 */
export async function updateCampaignBrief(id: string, workspaceId: string, changes: Record<string, unknown>): Promise<{
  brief: CampaignBrief | null
  error: string | null
}> {
  const { data, error } = await db.updateBrief(id, workspaceId, changes)
  if (error) return { brief: null, error: String(error) }
  return { brief: data as CampaignBrief, error: null }
}
