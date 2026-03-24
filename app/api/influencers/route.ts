import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission, canWrite } from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseBody, schemas } from '@/lib/api-schemas'
import { safeErrorMessage } from '@/lib/security'
import { logInfluencer, INF_MUTATION_EVENTS } from '@/lib/influencers/observability'
import { INF_DATA_012_CREATE_FAILED, INF_DATA_013_UPDATE_FAILED, INF_DATA_014_DELETE_FAILED } from '@/lib/influencers/errors'
import { resolveOperationId, mutationOk, mutationFail } from '@/lib/shared/mutation-response'
import { checkReceipt, recordReceipt, serverContentHash } from '@/lib/shared/mutation-receipts'

const INFLUENCER_SELECT = 'id, workspace_id, name, instagram, category, coupon_code, fee_type, monthly_fee, commission_pct, start_date, end_date, notes, is_active, tier, contract_status, followers_count, niche, total_sequences, utm_url, utm_source, utm_medium, utm_campaign, utm_full_url, created_at, updated_at'
const PERM = 'midia_analytics.influencers'
const FORBIDDEN = { error: 'Sem permissão para esta operação' }

export async function GET(req: NextRequest) {
  const workspace_id = req.nextUrl.searchParams.get('workspace_id')
  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, PERM)) return NextResponse.json(FORBIDDEN, { status: 403 })

  const adminSupabase = createAdminClient()
  const { data, error } = await adminSupabase
    .from('influencers')
    .select(INFLUENCER_SELECT)
    .eq('workspace_id', auth.workspaceId)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: safeErrorMessage(error) }, { status: 500 })
  return NextResponse.json({ influencers: data || [] })
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, schemas.influencerMutation)
  if (parsed.error) return parsed.error
  const { workspace_id, ...body } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!canWrite(auth)) return NextResponse.json(FORBIDDEN, { status: 403 })
  if (!body.name || !body.coupon_code) return NextResponse.json({ error: 'name, coupon_code required' }, { status: 400 })

  // ── Server-side idempotency ────────────────────────────────────────
  const hash = serverContentHash({ name: body.name, coupon_code: body.coupon_code, tier: body.tier })
  const receipt = await checkReceipt(auth.workspaceId, 'influencers', 'create_influencer', hash)
  if (receipt.isReplay) {
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_REPLAYED, { workspace_id: auth.workspaceId, data: { operation_id: receipt.operation_id, action: 'create' } })
    return mutationOk(receipt.operation_id, receipt.response_data, { replay: true })
  }

  const opId = resolveOperationId(parsed.data as Record<string, unknown>, 'influencers', 'create_influencer')
  logInfluencer(INF_MUTATION_EVENTS.MUTATION_STARTED, { workspace_id: auth.workspaceId, data: { operation_id: opId, action: 'create' } })

  const adminSupabase = createAdminClient()
  const { data, error } = await adminSupabase
    .from('influencers')
    .insert({
      workspace_id: auth.workspaceId, name: body.name, instagram: body.instagram ?? null,
      category: body.category ?? null, coupon_code: body.coupon_code.toUpperCase(),
      fee_type: body.fee_type || 'fixed', monthly_fee: body.monthly_fee || 0,
      commission_pct: body.commission_pct || 0, start_date: body.start_date || null,
      end_date: body.end_date || null, notes: body.notes || null,
      is_active: body.is_active !== false, tier: body.tier || 'micro',
      contract_status: body.contract_status || 'active', followers_count: body.followers_count || null,
      niche: body.niche || null, total_sequences: body.total_sequences || 3,
      utm_source: body.utm_source || null, utm_medium: body.utm_medium || 'influencer',
      utm_campaign: body.utm_campaign || null,
    })
    .select(INFLUENCER_SELECT)
    .single()

  if (error) {
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_FAILED, { workspace_id: auth.workspaceId, message: safeErrorMessage(error), data: { operation_id: opId } })
    return mutationFail(opId, 500, { code: INF_DATA_012_CREATE_FAILED.code, reason_code: 'db_error', message: safeErrorMessage(error) || INF_DATA_012_CREATE_FAILED.userMessage, retryable: INF_DATA_012_CREATE_FAILED.retryable })
  }

  const responseData = { influencer: data }
  await recordReceipt(auth.workspaceId, 'influencers', 'create_influencer', opId, hash, responseData)
  logInfluencer(INF_MUTATION_EVENTS.MUTATION_SUCCEEDED, { workspace_id: auth.workspaceId, data: { operation_id: opId, influencer_id: data.id } })
  return mutationOk(opId, responseData)
}

export async function PUT(req: NextRequest) {
  const parsed = await parseBody(req, schemas.influencerMutation)
  if (parsed.error) return parsed.error
  const { id, workspace_id, ...updates } = parsed.data

  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })
  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!canWrite(auth)) return NextResponse.json(FORBIDDEN, { status: 403 })

  // ── Server-side idempotency ────────────────────────────────────────
  const hash = serverContentHash({ id, ...updates })
  const receipt = await checkReceipt(auth.workspaceId, 'influencers', 'update_influencer', hash)
  if (receipt.isReplay) {
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_REPLAYED, { workspace_id: auth.workspaceId, data: { operation_id: receipt.operation_id, action: 'update', id } })
    return mutationOk(receipt.operation_id, receipt.response_data, { replay: true })
  }

  const opId = resolveOperationId(parsed.data as Record<string, unknown>, 'influencers', 'update_influencer')
  logInfluencer(INF_MUTATION_EVENTS.MUTATION_STARTED, { workspace_id: auth.workspaceId, data: { operation_id: opId, action: 'update', id } })

  const updatePayload: Record<string, unknown> = { ...updates }
  if (updates.coupon_code) updatePayload.coupon_code = updates.coupon_code.toUpperCase()
  updatePayload.updated_at = new Date().toISOString()

  const adminSupabase = createAdminClient()
  const { data, error } = await adminSupabase
    .from('influencers').update(updatePayload).eq('id', id).eq('workspace_id', auth.workspaceId).select(INFLUENCER_SELECT).single()

  if (error) {
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_FAILED, { workspace_id: auth.workspaceId, message: safeErrorMessage(error), data: { operation_id: opId } })
    return mutationFail(opId, 500, { code: INF_DATA_013_UPDATE_FAILED.code, reason_code: 'db_error', message: safeErrorMessage(error) || INF_DATA_013_UPDATE_FAILED.userMessage, retryable: INF_DATA_013_UPDATE_FAILED.retryable })
  }

  const responseData = { influencer: data }
  await recordReceipt(auth.workspaceId, 'influencers', 'update_influencer', opId, hash, responseData)
  logInfluencer(INF_MUTATION_EVENTS.MUTATION_SUCCEEDED, { workspace_id: auth.workspaceId, data: { operation_id: opId, id } })
  return mutationOk(opId, responseData)
}

export async function DELETE(req: NextRequest) {
  const parsed = await parseBody(req, schemas.influencerDelete)
  if (parsed.error) return parsed.error
  const { id, workspace_id } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!canWrite(auth)) return NextResponse.json(FORBIDDEN, { status: 403 })

  const opId = resolveOperationId(parsed.data as Record<string, unknown>, 'influencers', 'delete_influencer')
  logInfluencer(INF_MUTATION_EVENTS.MUTATION_STARTED, { workspace_id: auth.workspaceId, data: { operation_id: opId, action: 'delete', id } })

  const adminSupabase = createAdminClient()
  const { error } = await adminSupabase.from('influencers').delete().eq('id', id).eq('workspace_id', auth.workspaceId)

  if (error) {
    logInfluencer(INF_MUTATION_EVENTS.MUTATION_FAILED, { workspace_id: auth.workspaceId, message: safeErrorMessage(error), data: { operation_id: opId } })
    return mutationFail(opId, 500, { code: INF_DATA_014_DELETE_FAILED.code, reason_code: 'db_error', message: safeErrorMessage(error) || INF_DATA_014_DELETE_FAILED.userMessage, retryable: INF_DATA_014_DELETE_FAILED.retryable })
  }

  logInfluencer(INF_MUTATION_EVENTS.MUTATION_SUCCEEDED, { workspace_id: auth.workspaceId, data: { operation_id: opId, id } })
  return mutationOk(opId, { deleted: true, id })
}
