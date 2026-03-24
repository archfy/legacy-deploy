import { logIntegration } from '@/lib/integrations/observability'
import { parseBody, schemas } from '@/lib/api-schemas'
import { SYNCABLE_STATUSES } from '@/lib/integrations/status-model'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getErrorMessage } from '@/lib/error-utils'
import { getMlToken } from '@/lib/ml-token'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'

export const maxDuration = 300 // 5 min (Vercel Pro)

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))

type MercadoLivreIntegrationMetadata = {
  seller_id?: string
  last_finance_sync?: string
}

type MercadoLivreCollection = {
  id?: string | number
  date_created?: string
  date_approved?: string
  payment_type?: string
  operation_type?: string
  status?: string
  transaction_amount?: string | number
  total_paid_amount?: string | number
  net_received_amount?: string | number
  marketplace_fee?: string | number
  mercadopago_fee?: string | number
  finance_fee?: string | number
  reason?: string
  external_reference?: string | number
  currency_id?: string
}

type MercadoLivreCollectionSearchResponse = {
  results?: Array<{ collection?: MercadoLivreCollection } | MercadoLivreCollection>
  paging?: {
    total?: number
  }
}

type FinanceDebugInfo = {
  paging?: unknown
  first_result_keys: string[]
}

function unwrapCollection(
  result: { collection?: MercadoLivreCollection } | MercadoLivreCollection,
): MercadoLivreCollection | null {
  if ('collection' in result) {
    return result.collection ?? null
  }
  return result as MercadoLivreCollection
}

function daysAgoDate(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date
}

function getMonthChunks(months: number): { from: string; to: string; label: string }[] {
  const chunks: { from: string; to: string; label: string }[] = []
  const now = new Date()

  for (let i = months - 1; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const end = i === 0
      ? now
      : new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59)

    const from = start.toISOString().split('T')[0] + 'T00:00:00.000-00:00'
    const to = end.toISOString().split('T')[0] + 'T23:59:59.999-00:00'
    const label = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`

    chunks.push({ from, to, label })
  }

  return chunks
}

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

    const metadata = (integration?.metadata ?? null) as MercadoLivreIntegrationMetadata | null

    if (!metadata?.seller_id) {
      return NextResponse.json({ error: 'Seller ID not found' }, { status: 404 })
    }

    const sellerId = metadata.seller_id

    // Smart sync: if last_finance_sync exists, fetch last 2 days only; otherwise 6 months
    // force: true bypasses smart sync and pulls full 6 months
    const lastFinanceSync = force ? null : metadata.last_finance_sync
    let monthChunks: { from: string; to: string; label: string }[]

    if (lastFinanceSync) {
      const twoDaysAgo = daysAgoDate(2)
      const now = new Date()
      monthChunks = [{
        from: twoDaysAgo.toISOString().split('T')[0] + 'T00:00:00.000-00:00',
        to: now.toISOString().split('T')[0] + 'T23:59:59.999-00:00',
        label: 'last-2-days',
      }]
    } else {
      monthChunks = getMonthChunks(6)
    }

    // Use collections/search (only endpoint that works without special permissions)
    // No date filters supported — fetch all and filter client-side
    logIntegration('ml_finance_sync_log', { provider: 'mercadolivre', message: `ml_finance_sync_log` })

    const allCollections: MercadoLivreCollection[] = []
    let offset = 0
    const limit = 50
    let debugInfo: FinanceDebugInfo | null = null
    let apiError: string | null = null

    while (true) {
      const url =
        `https://api.mercadolibre.com/collections/search` +
        `?seller_id=${sellerId}` +
        `&sort=date_created&criteria=desc` +
        `&offset=${offset}&limit=${limit}`

      const res: Response = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(15000),
      })

      if (!res.ok) {
        const errText = await res.text()
        logIntegration('ml_finance_sync_error', { level: 'error', provider: 'mercadolivre', message: `ml_finance_sync_error` })
        apiError = `${res.status}: ${errText.slice(0, 200)}`
        break
      }

      const json = await res.json() as MercadoLivreCollectionSearchResponse

      if (offset === 0) {
        debugInfo = {
          paging: json.paging,
          first_result_keys: json.results?.[0] ? Object.keys(json.results[0]) : [],
        }
      }

      const results = json.results || []
      for (const r of results) {
        const collection = unwrapCollection(r)
        if (collection) {
          allCollections.push(collection)
        }
      }

      const total = json.paging?.total ?? 0
      if (offset + limit >= total || offset + limit >= 10000 || results.length === 0) break
      offset += limit

      await delay(200)
    }

    logIntegration('ml_finance_sync_log', { provider: 'mercadolivre', message: `ml_finance_sync_log` })

    // Filter by date range and group by month chunks
    let totalSynced = 0
    const monthResults: { month: string; operations: number }[] = []

    for (const chunk of monthChunks) {
      const chunkFrom = chunk.from.split('T')[0]
      const chunkTo = chunk.to.split('T')[0]

      const monthOps = allCollections.filter((collection) => {
        const createdAt = collection.date_created || collection.date_approved || ''
        const date = createdAt.split('T')[0]
        return date >= chunkFrom && date <= chunkTo
      })

      const opRows = monthOps.map((collection) => {
        const createdAt = collection.date_created || collection.date_approved || ''
        const date = createdAt ? createdAt.split('T')[0] : chunk.from.split('T')[0]

        return {
          workspace_id,
          operation_id: String(collection.id),
          date,
          type: collection.payment_type || collection.operation_type || 'payment',
          status: collection.status || 'approved',
          amount: Number(collection.transaction_amount || collection.total_paid_amount || 0),
          net_amount: Number(collection.net_received_amount || collection.transaction_amount || 0),
          fee_amount: Number(collection.marketplace_fee || 0) + Number(collection.mercadopago_fee || 0) + Number(collection.finance_fee || 0),
          description: collection.reason || '',
          reference_id: collection.external_reference ? String(collection.external_reference) : null,
          currency: collection.currency_id || 'BRL',
        }
      }).filter((row) => row.operation_id)

      let monthSynced = 0
      if (opRows.length > 0) {
        for (let i = 0; i < opRows.length; i += 200) {
          const batch = opRows.slice(i, i + 200)
          const { error: upsertErr } = await createAdminClient()
            .from('ml_finance_operations')
            .upsert(batch, { onConflict: 'workspace_id,operation_id' })
          if (upsertErr) {
            logIntegration('ml_finance_sync_error', { level: 'error', provider: 'mercadolivre', message: `ml_finance_sync_error` })
          } else {
            monthSynced += batch.length
          }
        }
      }

      totalSynced += monthSynced
      monthResults.push({ month: chunk.label, operations: monthSynced })
      logIntegration('ml_finance_sync_log', { provider: 'mercadolivre', message: `ml_finance_sync_log` })
    }

    // Update last_finance_sync in metadata
    await createAdminClient()
      .from('workspace_integrations')
      .update({
        metadata: { ...(metadata ?? {}), last_finance_sync: new Date().toLocaleDateString('sv-SE') },
      })
      .eq('workspace_id', workspace_id)
      .eq('provider', 'mercadolivre')

    return NextResponse.json({
      synced: totalSynced,
      months_processed: monthResults.length,
      months: monthResults,
      smart: !!lastFinanceSync,
      total_collections_fetched: allCollections.length,
      ...(debugInfo && { _debug: debugInfo }),
      ...(apiError && { _api_error: apiError }),
    })
  } catch (error: unknown) {
    const message = getErrorMessage(error)
    logIntegration('ml_finance_sync_error', { level: 'error', provider: 'mercadolivre', message: `ml_finance_sync_error` })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
