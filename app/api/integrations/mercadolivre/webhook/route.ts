import { env } from '@/lib/env'
import { integrationErrorResponse, INT_AUTH_002_INVALID_SIGNATURE } from '@/lib/integrations/errors'
import { logIntegration } from '@/lib/integrations/observability'
import { SYNCABLE_STATUSES } from '@/lib/integrations/status-model'
import { extractEventId, claimWebhookEvent } from '@/lib/integrations/webhook-dedup'
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createHmac, timingSafeEqual } from 'crypto'
import { getMlToken } from '@/lib/ml-token'
import { getErrorMessage } from '@/lib/error-utils'
import type {
  MercadoLivreBillingInfo,
  MercadoLivreClaim,
  MercadoLivreIntegrationMetadata,
  MercadoLivreOrder,
  MercadoLivreWebhookPayload,
} from '@/lib/types/external-apis'

export async function POST(request: Request) {
  try {
    const rawBody = await request.clone().text()

    // ── HMAC signature validation ──
    const webhookSecret = env.ML_WEBHOOK_SECRET
    if (webhookSecret) {
      const signature = request.headers.get('x-signature')

      if (!signature) {
        logIntegration('webhook_auth_failed', { level: 'warn', provider: 'mercadolivre', code: 'INT-AUTH-002', message: 'Missing signature header' })
        return integrationErrorResponse(INT_AUTH_002_INVALID_SIGNATURE, 401, { provider: 'mercadolivre', detail: 'missing header' })
      }

      const expected = createHmac('sha256', webhookSecret).update(rawBody).digest('hex')
      const sigBuffer = Buffer.from(signature, 'hex')
      const expectedBuffer = Buffer.from(expected, 'hex')

      if (sigBuffer.length !== expectedBuffer.length || !timingSafeEqual(sigBuffer, expectedBuffer)) {
        logIntegration('webhook_auth_failed', { level: 'warn', provider: 'mercadolivre', code: 'INT-AUTH-002', message: 'Signature mismatch' })
        return integrationErrorResponse(INT_AUTH_002_INVALID_SIGNATURE, 401, { provider: 'mercadolivre', detail: 'mismatch' })
      }
    }

    // ── Replay protection: dedup by event ID ──
    const supabase = createAdminClient()
    const eventId = extractEventId(request.headers, rawBody)
    const isNew = await claimWebhookEvent(supabase, 'mercadolivre', eventId)
    if (!isNew) {
      logIntegration('webhook_duplicate', { provider: 'mercadolivre', message: `Duplicate event: ${eventId}` })
      return NextResponse.json({ ok: true, duplicate: true })
    }

    const payload = JSON.parse(rawBody) as MercadoLivreWebhookPayload
    const { topic, resource, user_id } = payload

    logIntegration('webhook_received', { provider: 'mercadolivre', data: { topic, resource, user_id } })

    if (!topic || !resource || !user_id) {
      return NextResponse.json({ ok: true })
    }

    // Find workspace by seller_id matching user_id
    const { data: integrations } = await supabase
      .from('workspace_integrations')
      .select('workspace_id, metadata')
      .eq('provider', 'mercadolivre')
      .in('status', [...SYNCABLE_STATUSES])

    const integration = (integrations || []).find(
      (item) => String((item.metadata as MercadoLivreIntegrationMetadata | null)?.seller_id ?? '') === String(user_id)
    )

    if (!integration) {
      logIntegration('webhook_no_workspace', { level: 'warn', provider: 'mercadolivre', message: `No workspace for user_id: ${user_id}` })
      return NextResponse.json({ ok: true })
    }

    const workspaceId = integration.workspace_id

    // Handle orders_v2
    if (topic === 'orders_v2') {
      try {
        const accessToken = await getMlToken(workspaceId)

        // resource is like /orders/123456
        const orderId = resource.split('/').pop()
        const res: Response = await fetch(`https://api.mercadolibre.com/orders/${orderId}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(10000),
        })

        if (!res.ok) {
          logIntegration('webhook_fetch_failed', { level: 'error', provider: 'mercadolivre', message: `Fetch order failed: ${res.status}` })
          return NextResponse.json({ ok: true })
        }

        const order = await res.json() as MercadoLivreOrder
        const createdAt = order.date_created || ''
        const date = createdAt.split('T')[0] || ''
        const revenue = Number(order.total_amount || 0)

        // Fetch billing_info
        let marketplaceFee = 0
        let shippingCost = 0
        try {
          const billingRes: Response = await fetch(
            `https://api.mercadolibre.com/orders/${orderId}/billing_info`,
            {
              headers: { Authorization: `Bearer ${accessToken}` },
              signal: AbortSignal.timeout(10000),
            }
          )
          if (billingRes.ok) {
            const billing = await billingRes.json() as MercadoLivreBillingInfo
            for (const charge of billing.charges || []) {
              if (charge.name === 'marketplace_fee' || charge.type === 'marketplace_fee') {
                marketplaceFee += Math.abs(Number(charge.amount || 0))
              }
              if (charge.name === 'shipping' || charge.type === 'shipping') {
                shippingCost += Math.abs(Number(charge.amount || 0))
              }
            }
          }
        } catch {
          // billing may not be available
        }

        const items = (order.order_items || []).map((item) => ({
          item_id: String(item.item?.id || ''),
          title: item.item?.title || '',
          quantity: Number(item.quantity || 1),
          unit_price: Number(item.unit_price || 0),
          sku: item.item?.seller_sku || null,
        }))

        const payment = order.payments?.[0] || {}

        await createAdminClient()
          .from('ml_orders')
          .upsert({
            workspace_id: workspaceId,
            order_id: String(order.id),
            date,
            status: order.status || 'unknown',
            revenue,
            shipping_cost: shippingCost,
            marketplace_fee: marketplaceFee,
            net_revenue: revenue - marketplaceFee - shippingCost,
            payment_method: payment.payment_method_id || null,
            payment_status: payment.status || null,
            buyer_id: String(order.buyer?.id || ''),
            buyer_nickname: order.buyer?.nickname || '',
            items,
            shipping_id: order.shipping?.id ? String(order.shipping.id) : null,
            currency: order.currency_id || 'BRL',
          }, { onConflict: 'workspace_id,order_id' })

        logIntegration('webhook_processed', { provider: 'mercadolivre', message: `Order upserted: ${orderId}` })
      } catch (error: unknown) {
        logIntegration('webhook_process_error', { level: 'error', provider: 'mercadolivre', message: `Order error: ${getErrorMessage(error)}` })
      }
    }

    // Handle claims
    if (topic === 'claims') {
      try {
        const accessToken = await getMlToken(workspaceId)

        const claimId = resource.split('/').pop()
        const res: Response = await fetch(`https://api.mercadolibre.com/claims/${claimId}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(10000),
        })

        if (!res.ok) {
          logIntegration('webhook_fetch_failed', { level: 'error', provider: 'mercadolivre', message: `Fetch claim failed: ${res.status}` })
          return NextResponse.json({ ok: true })
        }

        const claim = await res.json() as MercadoLivreClaim

        await createAdminClient()
          .from('ml_claims')
          .upsert({
            workspace_id: workspaceId,
            claim_id: String(claim.id),
            order_id: claim.resource_id ? String(claim.resource_id) : null,
            type: claim.type || null,
            status: claim.status || null,
            reason: claim.reason_id || claim.reason || null,
            amount: Number(claim.players?.[0]?.amount || 0),
            resolution_type: claim.resolution?.reason || null,
            resolution_status: claim.resolution?.status || null,
            created_at_ml: claim.date_created || null,
          }, { onConflict: 'workspace_id,claim_id' })

        logIntegration('webhook_processed', { provider: 'mercadolivre', message: `Claim upserted: ${claimId}` })
      } catch (error: unknown) {
        logIntegration('webhook_process_error', { level: 'error', provider: 'mercadolivre', message: `Claim error: ${getErrorMessage(error)}` })
      }
    }

    return NextResponse.json({ ok: true })
  } catch (error: unknown) {
    logIntegration('webhook_error', { level: 'error', provider: 'mercadolivre', message: String(error) })
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 })
  }
}
