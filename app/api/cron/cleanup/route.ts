import { env } from '@/lib/env'
import { logIntegration } from '@/lib/integrations/observability'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getErrorMessage } from '@/lib/error-utils'
import { cleanupOldWebhookEvents } from '@/lib/integrations/webhook-dedup'
import type { AppDatabase } from '@/lib/types/app-database'

const supabase = createClient<AppDatabase>(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
)

export const maxDuration = 30

/**
 * /api/cron/cleanup — daily housekeeping
 *
 * Runs at 03:00 UTC (vercel.json). Tasks:
 *   1. webhook_events: deletes rows older than 7 days (dedup replay protection)
 *   2. (extensible: add future cleanup tasks here)
 *
 * Auth: CRON_SECRET bearer token (same as sync-metrics).
 */
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const results: Record<string, string> = {}
  const errors: string[] = []

  // ── Task 1: webhook_events cleanup ──
  try {
    await cleanupOldWebhookEvents(supabase)
    results.webhook_events = 'ok'
    logIntegration('cleanup_done', { message: 'webhook_events: cleaned up events > 7 days' })
  } catch (err: unknown) {
    const msg = `webhook_events: ${getErrorMessage(err)}`
    logIntegration('cleanup_error', { level: 'error', message: msg })
    errors.push(msg)
    results.webhook_events = 'error'
  }

  // ── (Future tasks go here) ──

  logIntegration('cleanup_complete', { message: 'Cleanup done', data: { results, errors: errors.length } })
  return NextResponse.json({
    tasks: results,
    ...(errors.length ? { errors } : {}),
  })
}
