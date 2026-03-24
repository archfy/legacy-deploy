import { parseBody, b3Schemas } from '@/lib/api-schemas'
import { env } from '@/lib/env'
import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { buildReportPayload, generateFallbackReport, type ReportInput } from '@/lib/performance/report'
import { logPerformance, PERF_EVENTS, withTiming, PERF_DEP_EVENTS } from '@/lib/performance/observability'
import { perfErrorResponse, perfEnvelopeResponse, PERF_AUTH_001_UNAUTHORIZED, PERF_AUTH_002_FORBIDDEN, PERF_INPUT_002_INVALID_BODY, PERF_DATA_002_REPORT_FAILED, PERF_DATA_004_REPORT_PROVIDER, PERF_DATA_005_REPORT_INPUT } from '@/lib/performance/errors'
import { checkAnthropicReady } from '@/lib/performance/dependencies'

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, b3Schemas.reportGenerate)
  if (parsed.error) return parsed.error
  const { workspace_id, totals, funnel, campaigns, period } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return perfErrorResponse(PERF_AUTH_001_UNAUTHORIZED, auth.status)
  if (!checkPermission(auth, 'midia_analytics.performance')) return perfErrorResponse(PERF_AUTH_002_FORBIDDEN, 403)
  if (!totals) return perfErrorResponse(PERF_INPUT_002_INVALID_BODY, 400)

  // Dependency gating: check Anthropic readiness
  const anthropicDep = checkAnthropicReady()
  if (anthropicDep.state !== 'ready') {
    logPerformance(PERF_DEP_EVENTS.DEPENDENCY_UNAVAILABLE, { workspace_id: auth.workspaceId, data: { dependency: 'anthropic_report', state: anthropicDep.state, code: PERF_DATA_004_REPORT_PROVIDER.code } })
    // Fallback: quantitative report without LLM (PERF_DATA_004)
    const input = { totals, funnel: funnel ?? [], campaigns: campaigns ?? [], period: period ?? '' } as unknown as ReportInput
    const fallback = generateFallbackReport(input)
    logPerformance(PERF_DEP_EVENTS.REPORT_FALLBACK_USED, { workspace_id: auth.workspaceId })
    return NextResponse.json(fallback)
  }

  const input = { totals, funnel: funnel ?? [], campaigns: campaigns ?? [], period: period ?? '' } as unknown as ReportInput

  // Validate input has meaningful data
  if (!totals.spend && !totals.revenue) {
    return perfEnvelopeResponse(PERF_DATA_005_REPORT_INPUT, 400, 'report_invalid_input')
  }

  const { systemPrompt, userMessage } = buildReportPayload(input)

  try {
    const anthropic = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 180_000 })
    const { result: message, duration_ms } = await withTiming(() => anthropic.messages.create({
      model: 'claude-sonnet-4-20250514', max_tokens: 4096,
      system: systemPrompt, messages: [{ role: 'user', content: userMessage }],
    }))

    const textBlock = message.content.find(b => b.type === 'text')
    if (!textBlock || textBlock.type !== 'text') {
      // Anthropic responded but no text — use fallback (PERF_DATA_002)
      const fallback = generateFallbackReport(input)
      logPerformance(PERF_DEP_EVENTS.REPORT_FALLBACK_USED, { workspace_id: auth.workspaceId, data: { reason: 'empty_response', code: PERF_DATA_002_REPORT_FAILED.code } })
      return NextResponse.json(fallback)
    }

    logPerformance(PERF_EVENTS.PERFORMANCE_REPORT_GENERATED, { workspace_id: auth.workspaceId, duration_ms })
    return NextResponse.json({ report: textBlock.text, fallback: false })
  } catch {
    // Anthropic call failed — degrade to fallback (PERF_DATA_002)
    logPerformance(PERF_DEP_EVENTS.DEPENDENCY_UNAVAILABLE, { workspace_id: auth.workspaceId, data: { dependency: 'anthropic_report', reason: 'api_call_failed', code: PERF_DATA_002_REPORT_FAILED.code } })
    const fallback = generateFallbackReport(input)
    logPerformance(PERF_DEP_EVENTS.REPORT_FALLBACK_USED, { workspace_id: auth.workspaceId })
    return NextResponse.json(fallback)
  }
}
