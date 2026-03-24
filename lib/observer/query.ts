/* ═══ MÓDULO: ObserverQuery ═══
   ID: M05
   ORIGEM: "observerQuery e readOnlyTenantProjection escopados por target_workspace_id, isolados do path normal"
   DEPENDE DE: M03 (ObserverContext)
   RECEBE: ObserverContext, table name, select columns
   EXPÕE: observerQuery, readOnlyTenantProjection
   ESTADO: none (pure query builders)
   BINDINGS CONTRATUAIS: leitura_soberana, read_only, invisibilidade
═══ */

import { createAdminClient } from '@/lib/supabase/admin'
import type { ObserverContext } from './context'

/**
 * Execute a read-only query scoped to the observer's target workspace.
 * Uses adminClient (service_role) to bypass RLS — the observer is NOT a member.
 * Returns raw data. The caller shapes the response.
 */
export async function observerQuery<T = unknown>(params: {
  ctx: ObserverContext
  table: string
  select: string
  filters?: Record<string, unknown>
  orderBy?: { column: string; ascending?: boolean }
  limit?: number
}): Promise<T[]> {
  const db = createAdminClient()

  let query = db
    .from(params.table as 'profiles') // generic table name — type narrowed at call site
    .select(params.select)
    .eq('workspace_id', params.ctx.target_workspace_id)

  if (params.filters) {
    for (const [key, value] of Object.entries(params.filters)) {
      if (value !== undefined && value !== null) {
        query = query.eq(key, value)
      }
    }
  }

  if (params.orderBy) {
    query = query.order(params.orderBy.column, { ascending: params.orderBy.ascending ?? false })
  }

  if (params.limit) {
    query = query.limit(params.limit)
  }

  const { data, error } = await query

  if (error) {
    throw new Error(`OBSERVER_QUERY_FAILED: ${error.message}`)
  }

  return (data ?? []) as T[]
}

/**
 * Read-only tenant projection: returns a summary of workspace data
 * visible to the observer based on their view_profile.
 *
 * This is the primary entry point for observer reads.
 * It does NOT create membership, does NOT alter state, does NOT emit side effects.
 */
export async function readOnlyTenantProjection(ctx: ObserverContext): Promise<{
  workspace: unknown
  members: unknown[]
  integrations: unknown[]
  metrics_summary: { ads_rows: number; ecommerce_rows: number; yampi_rows: number }
}> {
  const db = createAdminClient()
  const wsId = ctx.target_workspace_id

  // Workspace info
  const { data: workspace } = await db
    .from('workspaces')
    .select('id, name, slug, plan_type, is_active, created_at')
    .eq('id', wsId)
    .single()

  // Members (the observer is NOT in this list — invisible)
  const { data: members } = await db
    .from('workspace_members')
    .select('id, user_id, role, is_active, invited_at, accepted_at')
    .eq('workspace_id', wsId)
    .eq('is_active', true)

  // Integrations
  const { data: integrations } = await db
    .from('workspace_integrations')
    .select('id, provider, status, account_name, account_id, created_at, updated_at')
    .eq('workspace_id', wsId)

  // Metrics counts (not full data — projection)
  const { count: adsCount } = await db
    .from('ads_metrics')
    .select('id', { count: 'exact', head: true })
    .eq('workspace_id', wsId)

  const { count: ecomCount } = await db
    .from('ecommerce_metrics')
    .select('id', { count: 'exact', head: true })
    .eq('workspace_id', wsId)

  const { count: yampiCount } = await db
    .from('yampi_orders')
    .select('id', { count: 'exact', head: true })
    .eq('workspace_id', wsId)

  return {
    workspace,
    members: members ?? [],
    integrations: integrations ?? [],
    metrics_summary: {
      ads_rows: adsCount ?? 0,
      ecommerce_rows: ecomCount ?? 0,
      yampi_rows: yampiCount ?? 0,
    },
  }
}
