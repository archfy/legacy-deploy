// ═══════════════════════════════════════════════════════════════════════
// lib/ads-usage/observability.ts
// ═══════════════════════════════════════════════════════════════════════

export type AdLogEntry = {
  ts: string; service: 'ads-usage'; event: string; level: string
  workspace_id?: string; data?: Record<string, unknown>
}

export function logAds(event: string, opts: {
  level?: string; workspace_id?: string; data?: Record<string, unknown>
} = {}): AdLogEntry {
  const level = opts.level ?? 'info'
  const entry: AdLogEntry = {
    ts: new Date().toISOString(), service: 'ads-usage', event: `ad:${event}`, level,
    ...(opts.workspace_id ? { workspace_id: opts.workspace_id } : {}),
    ...(opts.data ? { data: opts.data } : {}),
  }
  const logFn = level === 'error' ? console.error : console.log
  if (process.env.NODE_ENV === 'production') logFn(JSON.stringify(entry))
  else logFn(`[ad:${event}]`, opts.data ?? '')
  return entry
}
