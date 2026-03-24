import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { safeErrorMessage } from '@/lib/security'
import { socialSchemas } from '@/lib/api-schemas'
import { socialErrorResponse, SL_INPUT_001_MISSING_WORKSPACE, SL_INPUT_002_INVALID_BODY, SL_AUTH_002_WORKSPACE_ACCESS, SL_DATA_001_FETCH_FAILED, SL_DATA_002_SAVE_FAILED } from '@/lib/social-listening/errors'
import { logSocial } from '@/lib/social-listening/observability'
import * as db from '@/lib/social-listening/db'

// GET /api/social/alerts — list alerts + unread count
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const workspace_id = sp.get('workspace_id')
  if (!workspace_id) return socialErrorResponse(SL_INPUT_001_MISSING_WORKSPACE, 400)

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const params = {
    status: sp.get('status') ?? undefined,
    severity: sp.get('severity') ?? undefined,
    limit: Math.min(parseInt(sp.get('limit') ?? '20'), 50),
  }

  const start = Date.now()
  const [alertsResult, unreadResult] = await Promise.all([
    db.fetchAlerts(auth.workspaceId, params),
    db.countUnreadAlerts(auth.workspaceId),
  ])

  if (alertsResult.error) return socialErrorResponse(SL_DATA_001_FETCH_FAILED, 500, { detail: safeErrorMessage(alertsResult.error) })

  logSocial('alerts_list', { workspace_id: auth.workspaceId, duration_ms: Date.now() - start, data: { count: alertsResult.data?.length ?? 0, unread: unreadResult.count } })
  return NextResponse.json({
    alerts: alertsResult.data ?? [],
    unread_count: unreadResult.count,
  })
}

// POST /api/social/alerts — actions (mark_read, mark_all_read, dismiss) + alert rules CRUD
export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = socialSchemas.alertAction.passthrough().safeParse(raw)
  if (!parsed.success) return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
  const body = parsed.data

  const auth = await verifyWorkspaceAccess(body.workspace_id)
  if ('error' in auth) return socialErrorResponse(SL_AUTH_002_WORKSPACE_ACCESS, auth.status)
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  switch (body.action) {
    case 'mark_read': {
      if (!body.alert_id) return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
      await db.updateAlertStatus(body.alert_id, auth.workspaceId, 'read')
      return NextResponse.json({ read: true })
    }

    case 'mark_all_read': {
      await db.markAllAlertsRead(auth.workspaceId)
      return NextResponse.json({ read: true })
    }

    case 'dismiss': {
      if (!body.alert_id) return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
      await db.updateAlertStatus(body.alert_id, auth.workspaceId, 'dismissed')
      return NextResponse.json({ dismissed: true })
    }

    // Alert Rules
    case 'list_rules': {
      const { data, error } = await db.fetchAlertRules(auth.workspaceId)
      if (error) return socialErrorResponse(SL_DATA_001_FETCH_FAILED, 500)
      return NextResponse.json({ rules: data ?? [] })
    }

    case 'create_rule': {
      if (!body.name || !body.rule_type) return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
      const { data, error } = await db.createAlertRule(auth.workspaceId, body.name as string, body.rule_type as string, (body.config ?? {}) as Record<string, unknown>)
      if (error) return socialErrorResponse(SL_DATA_002_SAVE_FAILED, 500)
      logSocial('alert_rule_created', { workspace_id: auth.workspaceId, data: { name: body.name, type: body.rule_type } })
      return NextResponse.json({ rule: data })
    }

    case 'toggle_rule': {
      if (!body.rule_id || body.is_active === undefined) return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
      await db.toggleAlertRule(body.rule_id as string, auth.workspaceId, body.is_active as boolean)
      return NextResponse.json({ toggled: true, is_active: body.is_active })
    }

    case 'delete_rule': {
      if (!body.rule_id) return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
      await db.deleteAlertRule(body.rule_id as string, auth.workspaceId)
      logSocial('alert_rule_deleted', { workspace_id: auth.workspaceId, data: { id: body.rule_id } })
      return NextResponse.json({ deleted: true })
    }

    default:
      return socialErrorResponse(SL_INPUT_002_INVALID_BODY, 400)
  }
}
