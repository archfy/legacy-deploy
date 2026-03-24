// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/attribution.ts
// GA4 attribution for Influencers Ops subdomain.
// Extracted from app/api/influencers/ga4-attribution/route.ts.
// ═══════════════════════════════════════════════════════════════════════

import { env } from '@/lib/env'
import type { WorkspaceIntegration } from '@/lib/types/app-database'
import type { GoogleOAuthTokenResponse } from '@/lib/types/external-apis'
import { createAdminClient } from '@/lib/supabase/admin'
import { logInfluencer } from "@/lib/influencers/observability"

type GoogleMeta = { ga4_property_id?: string }
type InfluencerRow = { id: string; name: string; utm_source: string | null; coupon_code: string }
type Ga4Row = { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] }

export type AttributionResult = {
  influencer_id: string
  utm_source: string | null
  sessions: number
  conversions: number
  conversion_rate: number
}

export async function resolveGa4Access(workspaceId: string) {
  const { data: integration } = await createAdminClient()
    .from('workspace_integrations')
    .select('access_token, refresh_token, token_expires_at, metadata')
    .eq('workspace_id', workspaceId)
    .eq('provider', 'google_ads')
    .single()

  if (!integration) return null

  const typed = integration as Pick<WorkspaceIntegration, 'access_token' | 'refresh_token' | 'token_expires_at' | 'metadata'>
  const meta = (typed.metadata ?? {}) as GoogleMeta
  if (!meta.ga4_property_id) return null

  let accessToken = typed.access_token
  if (typed.token_expires_at && new Date(typed.token_expires_at) < new Date()) {
    if (typed.refresh_token) {
      try {
        const res = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: env.GOOGLE_ADS_CLIENT_ID ?? '',
            client_secret: env.GOOGLE_ADS_CLIENT_SECRET ?? '',
            refresh_token: typed.refresh_token,
            grant_type: 'refresh_token',
          }),
        })
        const data = await res.json() as GoogleOAuthTokenResponse
        if (data.access_token) {
          accessToken = data.access_token
          await createAdminClient()
            .from('workspace_integrations')
            .update({
              access_token: accessToken,
              token_expires_at: new Date(Date.now() + (data.expires_in || 3600) * 1000).toISOString(),
            })
            .eq('workspace_id', workspaceId)
            .eq('provider', 'google_ads')
        }
      } catch (e) {
        logInfluencer('ga4_attribution_token_error', { level: 'error', message: String(e) })
      }
    }
  }

  return { accessToken, propertyId: meta.ga4_property_id }
}

export async function fetchInfluencersWithUtm(workspaceId: string): Promise<InfluencerRow[]> {
  const { data } = await createAdminClient()
    .from('influencers')
    .select('id, name, utm_source, coupon_code')
    .eq('workspace_id', workspaceId)
    .not('utm_source', 'is', null)
  return (data ?? []) as InfluencerRow[]
}

export async function fetchGa4Attribution(
  accessToken: string, propertyId: string,
  sources: string[], dateFrom: string, dateTo: string,
): Promise<Map<string, { sessions: number; conversions: number }>> {
  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateRanges: [{ startDate: dateFrom, endDate: dateTo }],
        dimensions: [{ name: 'sessionSource' }],
        metrics: [{ name: 'sessions' }, { name: 'conversions' }],
        dimensionFilter: { filter: { fieldName: 'sessionSource', inListFilter: { values: sources } } },
      }),
    },
  )
  if (!res.ok) {
    logInfluencer('ga4_attribution_report_error', { level: 'error', message: String(res.status) })
    return new Map()
  }
  const data = await res.json() as { rows?: Ga4Row[] }
  const map = new Map<string, { sessions: number; conversions: number }>()
  for (const row of data.rows || []) {
    const source = row.dimensionValues?.[0]?.value
    if (source) {
      map.set(source, {
        sessions: parseInt(row.metricValues?.[0]?.value || '0'),
        conversions: parseInt(row.metricValues?.[1]?.value || '0'),
      })
    }
  }
  return map
}

export function mapAttributionToInfluencers(
  influencers: InfluencerRow[], sourceMap: Map<string, { sessions: number; conversions: number }>,
): AttributionResult[] {
  return influencers.map(inf => {
    const ga4 = sourceMap.get(inf.utm_source ?? '') || { sessions: 0, conversions: 0 }
    return {
      influencer_id: inf.id, utm_source: inf.utm_source,
      sessions: ga4.sessions, conversions: ga4.conversions,
      conversion_rate: ga4.sessions > 0 ? Math.round((ga4.conversions / ga4.sessions) * 10000) / 100 : 0,
    }
  })
}
