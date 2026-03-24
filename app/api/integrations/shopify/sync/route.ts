import { logIntegration } from '@/lib/integrations/observability'
import { parseBody, schemas } from '@/lib/api-schemas'
import { SYNCABLE_STATUSES } from '@/lib/integrations/status-model'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { toBrazilDate, brazilDayStart, brazilDayEnd } from '@/lib/date-utils'
import { getErrorMessage } from '@/lib/error-utils'
import type { ShopifyOrder, ShopifyOrdersResponse } from '@/lib/types/external-apis'

export const maxDuration = 300 // 5 min (Vercel Pro)

function daysAgoDate(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, schemas.syncRequest)
  if (parsed.error) return parsed.error
  const { workspace_id, date_from, date_to } = parsed.data

  if (!workspace_id) {
    return NextResponse.json({ error: 'workspace_id required' }, { status: 400 })
  }

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data: integration } = await createAdminClient()
    .from('workspace_integrations')
    .select('access_token, account_id')
    .eq('workspace_id', workspace_id)
    .eq('provider', 'shopify')
    .in('status', [...SYNCABLE_STATUSES])
    .single()

  if (!integration?.account_id || !integration.access_token) {
    return NextResponse.json({ error: 'Shopify not connected' }, { status: 404 })
  }

  const domain = integration.account_id
  const since = date_from || toBrazilDate(daysAgoDate(180))
  const until = date_to || toBrazilDate()

  // shopify sync started

  try {
    const allOrders: ShopifyOrder[] = []
    let pageUrl: string | null =
      `https://${domain}/admin/api/2026-01/orders.json?status=any&financial_status=paid&created_at_min=${brazilDayStart(since)}&created_at_max=${brazilDayEnd(until)}&limit=250`
    let pageNum = 0
    const MAX_PAGES = 100

    while (pageUrl && pageNum < MAX_PAGES) {
      pageNum++
      const pageRes: Response = await fetch(pageUrl, {
        headers: { 'X-Shopify-Access-Token': integration.access_token },
        signal: AbortSignal.timeout(10000),
      })

      if (!pageRes.ok) {
        const errText = await pageRes.text()
        logIntegration('shopify_sync_error', { level: 'error', provider: 'shopify', message: errText })
        return NextResponse.json({ error: `Shopify API error: ${pageRes.status}` }, { status: 400 })
      }

      const data = await pageRes.json() as ShopifyOrdersResponse
      allOrders.push(...(data.orders || []))

      // Parse Link header for pagination
      const linkHeader: string | null = pageRes.headers.get('link')
      const nextMatch = linkHeader?.match(/<([^>]+)>;\s*rel="next"/)
      pageUrl = nextMatch ? nextMatch[1] : null
    }

    if (pageNum >= MAX_PAGES) {
      logIntegration('shopify_sync_warn', { level: 'warn', provider: 'shopify', message: `shopify_sync_warn` })
    }

    // Aggregate orders by day
    const dailyMap = new Map<string, { revenue: number; orders: number; items_sold: number }>()

    for (const order of allOrders) {
      const date = order.created_at?.slice(0, 10)
      if (!date) continue

      const existing = dailyMap.get(date) ?? { revenue: 0, orders: 0, items_sold: 0 }
      existing.revenue += Number(order.subtotal_price ?? order.total_price ?? 0)
      existing.orders += 1
      existing.items_sold += (order.line_items || []).reduce((sum, lineItem) => sum + (lineItem.quantity || 0), 0)
      dailyMap.set(date, existing)
    }

    const rows = Array.from(dailyMap.entries()).map(([date, d]) => ({
      workspace_id,
      provider: 'shopify',
      date,
      revenue: d.revenue,
      orders: d.orders,
      items_sold: d.items_sold,
      avg_ticket: d.orders > 0 ? d.revenue / d.orders : 0,
      sessions: 0,
      conversion_rate: 0,
      synced_at: new Date().toISOString(),
    }))

    // Sempre limpa o período, mesmo sem rows (pode ter dados antigos não-pagos)
    await createAdminClient()
      .from('ecommerce_metrics')
      .delete()
      .eq('workspace_id', workspace_id)
      .eq('provider', 'shopify')
      .gte('date', since)
      .lte('date', until)

    if (rows.length > 0) {

      for (let i = 0; i < rows.length; i += 500) {
        const batch = rows.slice(i, i + 500)
        const { error: insertError } = await createAdminClient().from('ecommerce_metrics').insert(batch)
        if (insertError) {
          logIntegration('shopify_sync_error', { level: 'error', provider: 'shopify', message: `shopify_sync_error` })
        }
      }
    }

    return NextResponse.json({ synced: rows.length, total_orders: allOrders.length, period: { since, until } })
  } catch (error: unknown) {
    const message = getErrorMessage(error)
    logIntegration('shopify_sync_error', { level: 'error', provider: 'shopify', message: `shopify_sync_error` })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
