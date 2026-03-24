import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { alertRuleCreateSchema, alertRulePatchSchema } from '@/lib/social-listening/contracts/schemas'
import { socialErrorResponse, SL_INPUT_001_MISSING_WORKSPACE, SL_AUTH_002_WORKSPACE_ACCESS, SL_DATA_001_FETCH_FAILED, SL_DATA_002_SAVE_FAILED, SL_INPUT_002_INVALID_BODY } from '@/lib/social-listening/errors'
import { logSocial } from '@/lib/social-listening/observability'
import * as db from '@/lib/social-listening/db'

export async function GET(req: NextRequest) {
  const start = Date.now()
  const workspace_id = req.nextUrl.searchParams.get('workspace_id')
  if (!workspace_id) return socialErrorResponse(SL_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data, error } = await db.fetchAlertRules(auth.workspaceId)
  if (error) return socialErrorResponse(SL_DATA_001_FETCH_FAILED, 500)
  logSocial('alert_rules_list', { workspace_id: auth.workspaceId, duration_ms: Date.now() - start })
  return NextResponse.json({ rules: data ?? [] })
}

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = alertRuleCreateSchema.safeParse(raw)
  if (!parsed.success) return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
  const body = parsed.data

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data, error } = await db.createAlertRule(auth.workspaceId, body.name, body.rule_type, body.config_json ?? {})
  if (error) return socialErrorResponse(SL_DATA_002_SAVE_FAILED, 500)

  logSocial('alert_rule_created', { workspace_id: auth.workspaceId, data: { name: body.name, type: body.rule_type } })
  return NextResponse.json({ rule: data })
}

export async function PATCH(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = alertRulePatchSchema.safeParse(raw)
  if (!parsed.success) return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
  const body = parsed.data

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  if (body.action === 'toggle') {
    await db.toggleAlertRule(body.rule_id, auth.workspaceId, body.is_active ?? true)
    return NextResponse.json({ toggled: true, is_active: body.is_active })
  }

  if (body.action === 'delete') {
    await db.deleteAlertRule(body.rule_id, auth.workspaceId)
    logSocial('alert_rule_deleted', { workspace_id: auth.workspaceId, data: { id: body.rule_id } })
    return NextResponse.json({ deleted: true })
  }

  return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
}
