// ═══════════════════════════════════════════════════════════════════════
// lib/pipeline/observability.ts
// ═══════════════════════════════════════════════════════════════════════

export type PipelineLogLevel = 'info' | 'warn' | 'error' | 'debug'

export type PipelineLogEntry = {
  ts: string; service: 'pipeline'; event: string; level: PipelineLogLevel
  workspace_id?: string; message?: string; duration_ms?: number; data?: Record<string, unknown>
}

export function logPipeline(event: string, opts: {
  level?: PipelineLogLevel; workspace_id?: string; message?: string
  data?: Record<string, unknown>; duration_ms?: number
} = {}): PipelineLogEntry {
  const level = opts.level ?? 'info'
  const entry: PipelineLogEntry = {
    ts: new Date().toISOString(), service: 'pipeline', event: `pl:${event}`, level,
    ...(opts.workspace_id ? { workspace_id: opts.workspace_id } : {}),
    ...(opts.message ? { message: opts.message } : {}),
    ...(opts.duration_ms != null ? { duration_ms: opts.duration_ms } : {}),
    ...(opts.data ? { data: opts.data } : {}),
  }
  const logFn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log
  if (process.env.NODE_ENV === 'production') logFn(JSON.stringify(entry))
  else {
    const ws = opts.workspace_id ? ` ws=${opts.workspace_id}` : ''
    logFn(`[pl:${event}]${ws}`, opts.message ?? '', opts.data ?? '')
  }
  return entry
}

export async function withTiming<T>(fn: () => Promise<T>): Promise<{ result: T; duration_ms: number }> {
  const start = Date.now()
  const result = await fn()
  return { result, duration_ms: Date.now() - start }
}

// ── Board-level telemetry ────────────────────────────────────────────

export type PipelineBoardTelemetry = {
  workspace_id: string
  board_id: string
  board_scope: string
  cards_loaded: number
  stages_populated: number
  enrichments_called: number
  duration_ms: number
}

export function logPipelineTelemetry(telemetry: PipelineBoardTelemetry): PipelineLogEntry {
  return logPipeline('board_telemetry', {
    workspace_id: telemetry.workspace_id,
    duration_ms: telemetry.duration_ms,
    data: {
      board_id: telemetry.board_id,
      board_scope: telemetry.board_scope,
      cards_loaded: telemetry.cards_loaded,
      stages_populated: telemetry.stages_populated,
      enrichments_called: telemetry.enrichments_called,
    },
  })
}
