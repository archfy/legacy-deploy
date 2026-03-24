import { logIntegration } from '@/lib/integrations/observability'
import { parseBody, schemas } from '@/lib/api-schemas'
import { SYNCABLE_STATUSES } from '@/lib/integrations/status-model'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getMlToken } from '@/lib/ml-token'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { getErrorMessage } from '@/lib/error-utils'
import type { AppDatabase, WorkspaceIntegration } from '@/lib/types/app-database'
import type {
  MercadoLivreClaim,
  MercadoLivreClaimsSearchResponse,
  MercadoLivreIntegrationMetadata,
} from '@/lib/types/external-apis'

export const maxDuration = 300 // 5 min (Vercel Pro)

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, schemas.syncRequest)
  if (parsed.error) return parsed.error
  const { workspace_id, force } = parsed.data

  if (!workspace_id) {
    return NextResponse.json({ error: 'workspace_id required' }, { status: 400 })
  }

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'integracoes')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const accessToken = await getMlToken(workspace_id)

    const { data: integration } = await createAdminClient()
      .from('workspace_integrations')
      .select('metadata')
      .eq('workspace_id', workspace_id)
      .eq('provider', 'mercadolivre')
      .in('status', [...SYNCABLE_STATUSES])
      .single()

    const typedIntegration = integration as Pick<WorkspaceIntegration, 'metadata'> | null
    const metadata = (typedIntegration?.metadata ?? {}) as MercadoLivreIntegrationMetadata

    if (!metadata.seller_id) {
      return NextResponse.json({ error: 'Seller ID not found' }, { status: 404 })
    }

    const sellerId = metadata.seller_id
    const lastSync = force ? null : metadata.last_claims_sync

    logIntegration('ml_claims_sync_log', { provider: 'mercadolivre', message: `ml_claims_sync_log` })

    // Paginate claims
    const allClaims: MercadoLivreClaim[] = []
    let offset = 0
    const limit = 50

    while (true) {
      const url =
        `https://api.mercadolibre.com/claims/search` +
        `?seller_id=${sellerId}` +
        `&offset=${offset}&limit=${limit}`

      const res: Response = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(15000),
      })

      if (!res.ok) {
        const errText = await res.text()
        logIntegration('ml_claims_sync_error', { level: 'error', provider: 'mercadolivre', message: errText })
        break
      }

      const json = await res.json() as MercadoLivreClaimsSearchResponse

      const results = json.data || json.results || []
      allClaims.push(...results)

      const total = json.paging?.total ?? json.total ?? 0
      if (offset + limit >= total || offset + limit >= 10000 || results.length === 0) break
      offset += limit

      await delay(200)
    }

    // Parse and upsert
    const claimRows: AppDatabase['public']['Tables']['ml_claims']['Insert'][] = allClaims.map((claim) => {
      const createdAt = claim.date_created || claim.created_at || ''

      return {
        workspace_id,
        claim_id: String(claim.id || claim.claim_id),
        order_id: claim.resource_id ? String(claim.resource_id) : null,
        type: claim.type || claim.claim_type || 'unknown',
        status: claim.status || 'unknown',
        reason: claim.reason || claim.reason_id || '',
        amount: Number(claim.amount || claim.claim_amount || 0),
        resolution_type: claim.resolution?.reason || claim.resolution_type || null,
        resolution_status: claim.resolution?.status || claim.resolution_status || null,
        created_at_ml: createdAt || null,
      }
    }).filter((row) => Boolean(row.claim_id))

    let totalSynced = 0
    if (claimRows.length > 0) {
      for (let i = 0; i < claimRows.length; i += 200) {
        const batch = claimRows.slice(i, i + 200)
        const { error: upsertErr } = await createAdminClient()
          .from('ml_claims')
          .upsert(batch, { onConflict: 'workspace_id,claim_id' })
        if (upsertErr) {
          logIntegration('ml_claims_sync_error', { level: 'error', provider: 'mercadolivre', message: `ml_claims_sync_error` })
        } else {
          totalSynced += batch.length
        }
      }
    }

    // Update last_claims_sync
    await createAdminClient()
      .from('workspace_integrations')
      .update({
        metadata: { ...metadata, last_claims_sync: new Date().toLocaleDateString('sv-SE') },
      })
      .eq('workspace_id', workspace_id)
      .eq('provider', 'mercadolivre')

    logIntegration('ml_claims_sync_log', { provider: 'mercadolivre', message: `ml_claims_sync_log` })

    return NextResponse.json({
      synced: totalSynced,
      total_found: allClaims.length,
      smart: !!lastSync,
    })
  } catch (error: unknown) {
    const message = getErrorMessage(error)
    logIntegration('ml_claims_sync_error', { level: 'error', provider: 'mercadolivre', message: `ml_claims_sync_error` })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
