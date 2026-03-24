// ═══════════════════════════════════════════════════════════════════════
// lib/influencers/coupons.ts
// Coupon creation/management for Influencers Ops subdomain.
// Extracted from app/api/influencers/create-coupon/route.ts.
// ═══════════════════════════════════════════════════════════════════════

import { env } from '@/lib/env'
import { createAdminClient } from '@/lib/supabase/admin'
import type { WorkspaceIntegration } from '@/lib/types/app-database'
import { logInfluencer } from '@/lib/influencers/observability'

type YampiMeta = { alias?: string; shop_alias?: string }

export type CreateCouponInput = {
  coupon_code: string
  discount_type: 'percent' | 'value'
  discount_value: number | string
  max_uses?: number | null
}

export type CreateCouponResult =
  | { success: true; coupon_id: string }
  | { success: false; error: string }
  | { success: false; cloudflare_blocked: true }

export async function resolveYampiAlias(workspaceId: string): Promise<string | null> {
  const { data } = await createAdminClient()
    .from('workspace_integrations')
    .select('access_token, metadata')
    .eq('workspace_id', workspaceId)
    .eq('provider', 'yampi')
    .single()
  if (!data) return null
  const typed = data as Pick<WorkspaceIntegration, 'metadata'>
  const meta = (typed.metadata ?? {}) as YampiMeta
  return meta.alias || meta.shop_alias || null
}

export async function createYampiCoupon(alias: string, input: CreateCouponInput): Promise<CreateCouponResult> {
  try {
    const res = await fetch(`https://api.dooki.com.br/v2/${alias}/catalog/discount-coupons`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Token': env.YAMPI_TOKEN ?? '',
        'User-Secret-Key': env.YAMPI_SECRET_KEY ?? '',
      },
      body: JSON.stringify({
        token: input.coupon_code.toUpperCase(),
        type: input.discount_type === 'percent' ? 'p' : 'f',
        value: String(input.discount_value),
        max_uses: input.max_uses || null,
        is_active: true,
      }),
      signal: AbortSignal.timeout(15000),
    })

    if (res.status === 403) return { success: false, cloudflare_blocked: true }
    if (!res.ok) {
      const errText = await res.text()
      logInfluencer('yampi_coupon_api_error', { level: 'error', message: `${res.status}: ${errText.slice(0, 200)}` })
      return { success: false, error: `Yampi retornou ${res.status}` }
    }

    const data = await res.json()
    return { success: true, coupon_id: data.data?.id }
  } catch (error: unknown) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      return { success: false, cloudflare_blocked: true }
    }
    logInfluencer('yampi_coupon_error', { level: 'error', message: String(error) })
    return { success: false, error: 'Erro ao criar cupom na Yampi' }
  }
}
