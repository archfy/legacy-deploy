import { parseBody, b3Schemas } from '@/lib/api-schemas'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { loadGoals, saveGoals } from '@/lib/performance/persistence'
import { logPerformance, PERF_STATE_EVENTS, PERF_MUTATION_EVENTS, withTiming } from '@/lib/performance/observability'
import { PERF_DATA_007_GOALS_SAVE_FAILED } from '@/lib/performance/errors'
import { perfErrorResponse, PERF_AUTH_001_UNAUTHORIZED, PERF_AUTH_002_FORBIDDEN, PERF_INPUT_002_INVALID_BODY } from '@/lib/performance/errors'
import { getBrazilNow } from '@/lib/performance/periods'
import { resolveOperationId, mutationOk, mutationFail } from '@/lib/shared/mutation-response'
import { checkReceipt, recordReceipt, serverContentHash } from '@/lib/shared/mutation-receipts'

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const workspace_id = sp.get('workspace_id')

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return perfErrorResponse(PERF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.performance')) return perfErrorResponse(PERF_AUTH_002_FORBIDDEN, 403)

  const brNow = getBrazilNow()
  const year = brNow.getUTCFullYear()
  const month = brNow.getUTCMonth() + 1

  const goals = await loadGoals(auth.workspaceId, year, month)
  return NextResponse.json({ goals, year, month })
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, b3Schemas.performanceGoals)
  if (parsed.error) return parsed.error
  const { workspace_id, ...goalsData } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return perfErrorResponse(PERF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.performance')) return perfErrorResponse(PERF_AUTH_002_FORBIDDEN, 403)
  if (!goalsData.meta_receita && !goalsData.meta_investimento) return perfErrorResponse(PERF_INPUT_002_INVALID_BODY, 400)

  const brNow = getBrazilNow()
  const year = brNow.getUTCFullYear()
  const month = brNow.getUTCMonth() + 1

  // ── Server-side idempotency ────────────────────────────────────────
  const hash = serverContentHash({ ...goalsData, year, month })
  const receipt = await checkReceipt(auth.workspaceId, 'performance', 'save_goals', hash)
  if (receipt.isReplay) {
    logPerformance(PERF_MUTATION_EVENTS.GOAL_SAVE_REPLAYED, { workspace_id: auth.workspaceId, data: { operation_id: receipt.operation_id } })
    return mutationOk(receipt.operation_id, receipt.response_data, { replay: true })
  }

  const opId = resolveOperationId(parsed.data as Record<string, unknown>, 'performance', 'save_goals')
  logPerformance(PERF_MUTATION_EVENTS.GOAL_SAVE_STARTED, { workspace_id: auth.workspaceId, data: { operation_id: opId } })

  try {
    const { duration_ms } = await withTiming(() => saveGoals(auth.workspaceId, year, month, goalsData))
    logPerformance(PERF_MUTATION_EVENTS.GOAL_SAVE_SUCCEEDED, { workspace_id: auth.workspaceId, duration_ms, data: { operation_id: opId } })
    logPerformance(PERF_STATE_EVENTS.GOALS_PERSISTED, { workspace_id: auth.workspaceId, duration_ms })

    const responseData = { goals: goalsData, year, month }
    await recordReceipt(auth.workspaceId, 'performance', 'save_goals', opId, hash, responseData)
    return mutationOk(opId, responseData)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error saving goals'
    logPerformance(PERF_MUTATION_EVENTS.GOAL_SAVE_FAILED, { workspace_id: auth.workspaceId, message, data: { operation_id: opId } })
    return mutationFail(opId, 500, { code: PERF_DATA_007_GOALS_SAVE_FAILED.code, reason_code: 'db_error', message: message || PERF_DATA_007_GOALS_SAVE_FAILED.userMessage, retryable: PERF_DATA_007_GOALS_SAVE_FAILED.retryable })
  }
}
