import { logIntegration } from '@/lib/integrations/observability'
import { getAccessToken } from '@/lib/integrations/token-refresh'
import { parseBody, schemas } from '@/lib/api-schemas'
import { integrationErrorResponse, INT_AUTH_001_TOKEN_EXPIRED } from '@/lib/integrations/errors'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { toBrazilDate, daysAgoDate } from '@/lib/date-utils'
import type { AppDatabase } from '@/lib/types/app-database'
import { safeErrorMessage } from '@/lib/security'
import type {
  Ga4RunReportResponse,
  GoogleIntegrationMetadata,
} from '@/lib/types/external-apis'

type Ga4DailyAggregate = {
  sessions: number
  organic_sessions: number
  paid_sessions: number
  direct_sessions: number
  social_sessions: number
}

export const maxDuration = 300 // 5 min (Vercel Pro)

const WORKSPACE_INTEGRATION_SELECT = 'id, workspace_id, provider, access_token, refresh_token, token_expires_at, metadata, updated_at'



const CHANNEL_MAP: Record<string, string> = {
  'Organic Search': 'organic_sessions',
  'Paid Search': 'paid_sessions',
  'Direct': 'direct_sessions',
  'Organic Social': 'social_sessions',
  'Paid Social': 'social_sessions',
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, schemas.workspaceOnly)
  if (parsed.error) return parsed.error
  const { workspace_id } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data: integration } = await createAdminClient()
    .from('workspace_integrations')
    .select(WORKSPACE_INTEGRATION_SELECT)
    .eq('workspace_id', workspace_id)
    .eq('provider', 'google_ads')
    .single()

  if (!integration) return NextResponse.json({ error: 'Google not connected' }, { status: 404 })

  const metadata = (integration.metadata ?? {}) as GoogleIntegrationMetadata
  const propertyId = metadata.ga4_property_id

  if (!propertyId) {
    return NextResponse.json({ error: 'GA4 property not configured. Select a property first.' }, { status: 400 })
  }

  const accessToken = await getAccessToken(integration)
  if (!accessToken) return integrationErrorResponse(INT_AUTH_001_TOKEN_EXPIRED, 401, { provider: 'ga4' })

  // Smart sync: if last_ga4_sync exists → last 3 days, else → last 90 days
  const lastSync = metadata.last_ga4_sync
  const since = lastSync
    ? toBrazilDate(daysAgoDate(3))
    : toBrazilDate(daysAgoDate(90))
  const until = toBrazilDate()

  logIntegration('ga4_sync_log', { provider: 'ga4', message: `ga4_sync_log` })

  try {
    const reportRes = await fetch(
      `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          dateRanges: [{ startDate: since, endDate: until }],
          dimensions: [
            { name: 'date' },
            { name: 'sessionDefaultChannelGrouping' },
          ],
          metrics: [
            { name: 'sessions' },
            { name: 'totalUsers' },
            { name: 'newUsers' },
          ],
          limit: 10000,
        }),
        signal: AbortSignal.timeout(15000),
      }
    )

    if (!reportRes.ok) {
      const errData = await reportRes.json().catch(() => null) as Ga4RunReportResponse | null
      const errMsg = errData?.error?.message || `GA4 API error (${reportRes.status})`
      logIntegration('ga4_sync_error', { level: 'error', provider: 'ga4', message: `ga4_sync_error` })
      return NextResponse.json({ error: errMsg }, { status: reportRes.status })
    }

    const reportData = await reportRes.json() as Ga4RunReportResponse
    const rows = reportData.rows ?? []

    // Aggregate by date
    const dateMap = new Map<string, Ga4DailyAggregate>()

    for (const row of rows) {
      const rawDate = row.dimensionValues?.[0]?.value ?? '' // YYYYMMDD
      const channel = row.dimensionValues?.[1]?.value ?? ''
      const sessions = parseInt(row.metricValues?.[0]?.value ?? '0')

      // Convert YYYYMMDD to YYYY-MM-DD
      const date = rawDate.length === 8
        ? `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`
        : rawDate

      if (!date || date.length !== 10) continue

      const existing = dateMap.get(date) || {
        sessions: 0, organic_sessions: 0, paid_sessions: 0,
        direct_sessions: 0, social_sessions: 0,
      }

      existing.sessions += sessions

      const field = CHANNEL_MAP[channel] as keyof Ga4DailyAggregate | undefined
      if (field) {
        existing[field] += sessions
      }

      dateMap.set(date, existing)
    }

    // Upsert into ga4_metrics
    const upsertRows: AppDatabase['public']['Tables']['ga4_metrics']['Insert'][] = Array.from(dateMap.entries()).map(([date, data]) => ({
      workspace_id,
      date,
      ...data,
      updated_at: new Date().toISOString(),
    }))

    if (upsertRows.length > 0) {
      // Delete existing rows for the period, then insert
      await createAdminClient()
        .from('ga4_metrics')
        .delete()
        .eq('workspace_id', workspace_id)
        .gte('date', since)
        .lte('date', until)

      const { error: insertErr } = await createAdminClient().from('ga4_metrics').insert(upsertRows)
      if (insertErr) {
        logIntegration('ga4_sync_error', { level: 'error', provider: 'ga4', message: `ga4_sync_error` })
        return NextResponse.json({ error: safeErrorMessage(insertErr) }, { status: 500 })
      }
    }

    // Update last_ga4_sync in metadata
    await createAdminClient()
      .from('workspace_integrations')
      .update({
        metadata: { ...metadata, last_ga4_sync: new Date().toLocaleDateString('sv-SE') },
      })
      .eq('workspace_id', workspace_id)
      .eq('provider', 'google_ads')

    logIntegration('ga4_sync_log', { provider: 'ga4', message: `ga4_sync_log` })
    return NextResponse.json({
      synced_days: upsertRows.length,
      date_range: { since, until },
      smart: !!lastSync,
    })
  } catch (err: unknown) {
    logIntegration('ga4_sync_error', { level: 'error', provider: 'ga4', message: `ga4_sync_error` })
    return NextResponse.json({ error: safeErrorMessage(err) }, { status: 500 })
  }
}
