import { parseBody, b3Schemas } from '@/lib/api-schemas'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { fetchPerformanceMetrics, fetchIntegrationsStatus, fetchGoalsFromPlan } from '@/lib/performance/db'
import { logPerformance, PERF_EVENTS, withTiming } from '@/lib/performance/observability'
import { perfErrorResponse, PERF_AUTH_001_UNAUTHORIZED, PERF_AUTH_002_FORBIDDEN, PERF_INPUT_003_INVALID_PERIOD, PERF_INPUT_004_MISSING_DATES, PERF_DATA_006_RPC_FAILED } from '@/lib/performance/errors'

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, b3Schemas.performanceMetrics)
  if (parsed.error) return parsed.error
  const { workspace_id, date_from, date_to, include_goals } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return perfErrorResponse(PERF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.performance')) return perfErrorResponse(PERF_AUTH_002_FORBIDDEN, 403)
  if (!date_from || !date_to) return perfErrorResponse(PERF_INPUT_004_MISSING_DATES, 400)
  if (date_from > date_to) return perfErrorResponse(PERF_INPUT_003_INVALID_PERIOD, 400)

  try {
    const { result, duration_ms } = await withTiming(() => Promise.all([
      fetchPerformanceMetrics(auth.workspaceId, date_from, date_to),
      fetchIntegrationsStatus(auth.workspaceId),
      include_goals ? fetchGoalsFromPlan(auth.workspaceId) : Promise.resolve(undefined),
    ]))
    const [metrics, integrations, goals] = result

    logPerformance(PERF_EVENTS.METRICS_DASHBOARD_LOADED, { workspace_id: auth.workspaceId, duration_ms })

    return NextResponse.json({ metrics, integrations, ...(goals ? { goals } : {}) })
  } catch {
    return perfErrorResponse(PERF_DATA_006_RPC_FAILED, 500, { workspace_id: auth.workspaceId })
  }
}
