import { logSocial } from '@/lib/social-listening/observability'
import { env } from '@/lib/env'
import { NextRequest, NextResponse } from 'next/server'

import { runSocialSync } from '@/lib/social-listening/scheduler'
import { logScan } from '@/lib/social-listening/scan-observability'


export async function GET(req: NextRequest) {
  logSocial('cron_social_sync_get_called', {})
  const start = Date.now()
  const cronSecret = env.CRON_SECRET
  if (!cronSecret || req.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  logScan('social_scan_started', { message: 'Cron social sync triggered' })

  // Collect unique workspaces with active watchlists
  // (fetchActiveWatchlists is per-workspace; we need all workspaces, so use a broad query via db)
  const { db } = await import('@/lib/social-listening/db')
  const { data: watchlists } = await db().from('social_watchlists').select('workspace_id').eq('status', 'active')
  const uniqueWs = [...new Set((watchlists as Array<{ workspace_id: string }> ?? []).map(w => w.workspace_id))]

  const results = []
  for (const wsId of uniqueWs) {
    try {
      results.push({ workspace_id: wsId, ...(await runSocialSync(wsId)) })
    } catch (err) {
      results.push({ workspace_id: wsId, error: err instanceof Error ? err.message : String(err) })
    }
  }

  return NextResponse.json({ workspaces_processed: uniqueWs.length, results, duration_ms: Date.now() - start })
}
