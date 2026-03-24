import { logIntegration } from '@/lib/integrations/observability'
import { parseBody, schemas } from '@/lib/api-schemas'
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { aggregateOrdersToMetrics } from '@/lib/yampi/parser'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { getErrorMessage } from '@/lib/error-utils'
import type { AppDatabase } from '@/lib/types/app-database'
import { safeErrorMessage } from '@/lib/security'

export const maxDuration = 300 // 5 min (Vercel Pro)

type AggregateSourceOrder = Pick<
  AppDatabase['public']['Tables']['yampi_orders']['Row'],
  'date' | 'status' | 'payment_method' | 'revenue'
>

export async function POST(request: Request) {
  try {
    const parsed = await parseBody(request, schemas.workspaceOnly)
    if (parsed.error) return parsed.error
    const { workspace_id } = parsed.data

    const auth = await verifyWorkspaceAccess(workspace_id)
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const supabase = createAdminClient()

    // Fetch ALL yampi_orders for this workspace (paginated to avoid 1000-row limit)
    const allOrders: AggregateSourceOrder[] = []
    let from = 0
    const PAGE_SIZE = 1000

    while (true) {
      const { data, error } = await supabase
        .from('yampi_orders')
        .select('date, status, payment_method, revenue')
        .eq('workspace_id', workspace_id)
        .range(from, from + PAGE_SIZE - 1)
        .order('date', { ascending: true })

      if (error) {
        logIntegration('yampi_aggregate_error', { level: 'error', provider: 'yampi', message: `yampi_aggregate_error` })
        return NextResponse.json({ error: safeErrorMessage(error) }, { status: 500 })
      }

      if (!data || data.length === 0) break
      allOrders.push(...data)
      if (data.length < PAGE_SIZE) break
      from += PAGE_SIZE
    }

    if (allOrders.length === 0) {
      return NextResponse.json({ days_aggregated: 0, total_orders: 0 })
    }

    // Aggregate using shared function
    const metricRows = aggregateOrdersToMetrics(
      allOrders.map((order) => ({ ...order, revenue: order.revenue ?? 0 })),
      auth.workspaceId,
    )

    // Upsert in batches
    for (let i = 0; i < metricRows.length; i += 500) {
      const batch = metricRows.slice(i, i + 500)
      const { error: upsertErr } = await supabase
        .from('yampi_metrics')
        .upsert(batch, { onConflict: 'workspace_id,date' })
      if (upsertErr) {
        logIntegration('yampi_aggregate_error', { level: 'error', provider: 'yampi', message: `yampi_aggregate_error` })
      }
    }

    return NextResponse.json({
      days_aggregated: metricRows.length,
      total_orders: allOrders.length,
    })
  } catch (error: unknown) {
    const message = getErrorMessage(error)
    logIntegration('yampi_aggregate_error', { level: 'error', provider: 'yampi', message: `yampi_aggregate_error` })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
