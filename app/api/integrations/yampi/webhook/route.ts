import { env } from '@/lib/env'
import { integrationErrorResponse, INT_AUTH_002_INVALID_SIGNATURE } from '@/lib/integrations/errors'
import { logIntegration } from '@/lib/integrations/observability'
import { SYNCABLE_STATUSES } from '@/lib/integrations/status-model'
import { extractEventId, claimWebhookEvent } from '@/lib/integrations/webhook-dedup'
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createHmac, timingSafeEqual } from 'crypto'
import { parseYampiOrder, aggregateOrdersToMetrics } from '@/lib/yampi/parser'

export async function POST(request: Request) {
  try {
    logIntegration('webhook_received', { provider: 'yampi' })

    const rawBody = await request.clone().text()

    // ── HMAC signature validation ──
    const webhookSecret = env.YAMPI_WEBHOOK_SECRET
    // secret presence checked

    if (webhookSecret) {
      const signature = request.headers.get('x-yampi-hmac-sha256')
        ?? request.headers.get('x-yampi-signature')

      // signature extracted

      if (!signature) {
        logIntegration('webhook_auth_failed', { level: 'warn', provider: 'yampi', code: 'INT-AUTH-002', message: 'Missing signature header' })
        return integrationErrorResponse(INT_AUTH_002_INVALID_SIGNATURE, 401, { provider: 'yampi', detail: 'missing header' })
      }

      const expected = createHmac('sha256', webhookSecret).update(rawBody).digest('base64')

      const a = Buffer.from(signature, 'utf8')
      const b = Buffer.from(expected, 'utf8')

      if (a.length !== b.length || !timingSafeEqual(a, b)) {
        logIntegration('webhook_auth_failed', { level: 'warn', provider: 'yampi', code: 'INT-AUTH-002', message: 'Signature mismatch' })
        return integrationErrorResponse(INT_AUTH_002_INVALID_SIGNATURE, 401, { provider: 'yampi', detail: 'mismatch' })
      }
    }

    // ── Replay protection: dedup by event ID ──
    const supabase = createAdminClient()
    const eventId = extractEventId(request.headers, rawBody)
    const isNew = await claimWebhookEvent(supabase, 'yampi', eventId)
    if (!isNew) {
      logIntegration('webhook_duplicate', { provider: 'yampi', message: `Duplicate event: ${eventId}` })
      return NextResponse.json({ received: true, duplicate: true })
    }

    const payload = JSON.parse(rawBody)
    const resource = payload.resource
    if (!resource) return NextResponse.json({ received: true })

    // Busca workspace com integração yampi ativa
    const { data: integration } = await supabase
      .from('workspace_integrations')
      .select('workspace_id')
      .eq('provider', 'yampi')
      .in('status', [...SYNCABLE_STATUSES])
      .single()

    if (!integration) return NextResponse.json({ received: true })

    const workspace_id = integration.workspace_id

    // Parse using shared parser (consistent normalization)
    const order = parseYampiOrder(resource, workspace_id)

    // Upsert pedido
    await supabase.from('yampi_orders').upsert(order, { onConflict: 'workspace_id,order_id' })

    // Recalcula métricas do dia using shared aggregator
    const { data: dayOrders } = await supabase
      .from('yampi_orders')
      .select('date, status, revenue, payment_method')
      .eq('workspace_id', workspace_id)
      .eq('date', order.date)

    if (dayOrders && dayOrders.length > 0) {
      const metrics = aggregateOrdersToMetrics(dayOrders as { date: string; status: string; revenue: number; payment_method: string }[], workspace_id)
      if (metrics.length > 0) {
        await supabase.from('yampi_metrics').upsert(metrics[0], { onConflict: 'workspace_id,date' })
      }
    }

    return NextResponse.json({ received: true })
  } catch (e) {
    logIntegration('webhook_error', { level: 'error', provider: 'yampi', message: String(e) })
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 })
  }
}
