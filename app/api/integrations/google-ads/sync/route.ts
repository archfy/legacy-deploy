import { logIntegration } from '@/lib/integrations/observability'
import { env } from '@/lib/env'
import { getAccessToken } from '@/lib/integrations/token-refresh'
import { parseBody, schemas } from '@/lib/api-schemas'
import { integrationErrorResponse, INT_AUTH_001_TOKEN_EXPIRED } from '@/lib/integrations/errors'
import { SYNCABLE_STATUSES } from '@/lib/integrations/status-model'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { toBrazilDate, daysAgoDate } from '@/lib/date-utils'
import type { AppDatabase } from '@/lib/types/app-database'
import { safeErrorMessage } from '@/lib/security'
import type {
  GoogleAdsSearchResult,
  GoogleAdsSearchStreamResponse,
  GoogleIntegrationMetadata,
} from '@/lib/types/external-apis'

export const maxDuration = 300 // 5 min (Vercel Pro)

const WORKSPACE_INTEGRATION_SELECT = 'id, workspace_id, provider, access_token, refresh_token, account_id, status, token_expires_at, metadata, updated_at'



export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, schemas.syncRequest)
  if (parsed.error) return parsed.error
  const { workspace_id, date_from, date_to } = parsed.data

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data: integration } = await createAdminClient()
    .from('workspace_integrations')
    .select(WORKSPACE_INTEGRATION_SELECT)
    .eq('workspace_id', workspace_id)
    .eq('provider', 'google_ads')
    .in('status', [...SYNCABLE_STATUSES])
    .single()

  if (!integration?.account_id) return NextResponse.json({ error: 'Google Ads not connected' }, { status: 404 })

  const accessToken = await getAccessToken(integration)
  if (!accessToken) return integrationErrorResponse(INT_AUTH_001_TOKEN_EXPIRED, 401, { provider: 'google_ads' })

  // Smart sync: if last_sync exists, always re-fetch last 3 days; otherwise full 180 days
  const metadata = (integration.metadata ?? {}) as GoogleIntegrationMetadata
  const lastSync = metadata.last_sync
  const fallbackSince = toBrazilDate(daysAgoDate(180))
  const smartSince = lastSync
    ? toBrazilDate(daysAgoDate(3))
    : fallbackSince
  const since = date_from || smartSince
  const until = date_to || toBrazilDate()

  logIntegration('google_ads_sync_log', { provider: 'google_ads', message: `google_ads_sync_log` })

  // ── Validate date format to prevent GAQL injection ──
  const dateRe = /^\d{4}-\d{2}-\d{2}$/
  if (!dateRe.test(since) || !dateRe.test(until)) {
    return NextResponse.json({ error: 'Invalid date format' }, { status: 400 })
  }

  const customerId = integration.account_id.replace(/-/g, '')
  const loginCustomerId = (env.GOOGLE_ADS_MCC_ID ?? '').replace(/-/g, '') || customerId

  try {
    const query = `SELECT campaign.id, campaign.name, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions, metrics.conversions_value, metrics.ctr, metrics.average_cpc, metrics.average_cpm, segments.date FROM campaign WHERE segments.date BETWEEN '${since}' AND '${until}' AND campaign.status != 'REMOVED' ORDER BY segments.date`

    const searchRes = await fetch(
      `https://googleads.googleapis.com/v23/customers/${customerId}/googleAds:searchStream`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'developer-token': env.GOOGLE_ADS_DEVELOPER_TOKEN ?? '',
          'login-customer-id': loginCustomerId,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query }),
        signal: AbortSignal.timeout(15000),
      }
    )
    const searchData = await searchRes.json() as GoogleAdsSearchStreamResponse
    const apiError = Array.isArray(searchData) ? null : searchData.error

    if (apiError) {
      logIntegration('google_ads_sync_error', { level: 'error', provider: 'google_ads', message: `google_ads_sync_error` })
      return NextResponse.json({ error: safeErrorMessage(apiError) }, { status: 400 })
    }

    const results: GoogleAdsSearchResult[] = Array.isArray(searchData)
      ? searchData.flatMap((chunk) => chunk.results ?? [])
      : searchData.results ?? []

    const rows: AppDatabase['public']['Tables']['ads_metrics']['Insert'][] = results.map((r) => {
      const spend = Number(r.metrics?.costMicros ?? 0) / 1_000_000
      const revenue = Number(r.metrics?.conversionsValue ?? 0)
      return {
        workspace_id, provider: 'google_ads', date: r.segments?.date,
        campaign_id: r.campaign?.id?.toString(), campaign_name: r.campaign?.name,
        adset_id: null, adset_name: null, spend,
        impressions: Number(r.metrics?.impressions ?? 0),
        clicks: Number(r.metrics?.clicks ?? 0),
        conversions: Math.round(Number(r.metrics?.conversions ?? 0)),
        revenue, cpm: Number(r.metrics?.averageCpm ?? 0) / 1_000_000,
        cpc: Number(r.metrics?.averageCpc ?? 0) / 1_000_000,
        ctr: Number(r.metrics?.ctr ?? 0) * 100,
        roas: spend > 0 ? revenue / spend : 0,
        synced_at: new Date().toISOString(),
      }
    }).filter((row) => Boolean(row.date && row.campaign_id))

    if (rows.length > 0) {
      await createAdminClient()
        .from('ads_metrics')
        .delete()
        .eq('workspace_id', workspace_id)
        .eq('provider', 'google_ads')
        .gte('date', since)
        .lte('date', until)
      await createAdminClient().from('ads_metrics').insert(rows)
    }

    // Update last_sync in metadata
    await createAdminClient()
      .from('workspace_integrations')
      .update({ metadata: { ...metadata, last_sync: new Date().toLocaleDateString('sv-SE') } })
      .eq('workspace_id', workspace_id)
      .eq('provider', 'google_ads')

    logIntegration('google_ads_sync_log', { provider: 'google_ads', message: `google_ads_sync_log` })
    return NextResponse.json({ synced: rows.length, period: { since, until }, smart: !!lastSync })
  } catch (err: unknown) {
    logIntegration('google_ads_sync_error', { level: 'error', provider: 'google_ads', message: `google_ads_sync_error` })
    return NextResponse.json({ error: safeErrorMessage(err) }, { status: 500 })
  }
}
