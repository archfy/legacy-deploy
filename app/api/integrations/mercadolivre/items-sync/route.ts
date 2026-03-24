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
  MercadoLivreIntegrationMetadata,
  MercadoLivreItem,
  MercadoLivreItemWrapper,
  MercadoLivreSearchResponse,
} from '@/lib/types/external-apis'

export const maxDuration = 300 // 5 min (Vercel Pro)

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))

function isWrappedItem(
  wrapper: MercadoLivreItem | MercadoLivreItemWrapper,
): wrapper is MercadoLivreItemWrapper {
  return typeof wrapper === 'object' && wrapper !== null && 'body' in wrapper
}

function unwrapItem(wrapper: MercadoLivreItem | MercadoLivreItemWrapper): MercadoLivreItem {
  return isWrappedItem(wrapper) ? (wrapper.body ?? { id: undefined }) : wrapper
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, schemas.workspaceOnly)
  if (parsed.error) return parsed.error
  const { workspace_id } = parsed.data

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

    // Step 1: Get all active item IDs (paginated)
    const allItemIds: string[] = []
    let offset = 0
    const limit = 50

    while (true) {
      const url =
        `https://api.mercadolibre.com/users/${sellerId}/items/search` +
        `?status=active&limit=${limit}&offset=${offset}`

      const res: Response = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(15000),
      })

      if (!res.ok) {
        logIntegration('ml_items_sync_error', { level: 'error', provider: 'mercadolivre', message: `ml_items_sync_error` })
        break
      }

      const json = await res.json() as MercadoLivreSearchResponse
      const results = json.results || []
      allItemIds.push(...results.map((id) => String(id)))

      const total = json.paging?.total ?? 0
      if (offset + limit >= total || results.length === 0) break
      offset += limit
      await delay(200)
    }

    logIntegration('ml_items_sync_log', { provider: 'mercadolivre', message: `ml_items_sync_log` })

    // Step 2: Fetch item details in batches of 20 (ML multi-get)
    const inventoryRows: AppDatabase['public']['Tables']['ml_inventory']['Insert'][] = []

    for (let i = 0; i < allItemIds.length; i += 20) {
      const batch = allItemIds.slice(i, i + 20)
      const ids = batch.join(',')

      const res: Response = await fetch(
        `https://api.mercadolibre.com/items?ids=${ids}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(15000),
        },
      )

      if (!res.ok) {
        logIntegration('ml_items_sync_error', { level: 'error', provider: 'mercadolivre', message: `ml_items_sync_error` })
        // Fallback: fetch one by one
        for (const itemId of batch) {
          try {
            const singleRes: Response = await fetch(
              `https://api.mercadolibre.com/items/${itemId}`,
              {
                headers: { Authorization: `Bearer ${accessToken}` },
                signal: AbortSignal.timeout(10000),
              },
            )
            if (singleRes.ok) {
              const item = await singleRes.json() as MercadoLivreItem
              inventoryRows.push(parseItem(workspace_id, item))
            }
          } catch (error: unknown) {
            logIntegration('ml_items_sync_error', { level: 'error', provider: 'mercadolivre', message: String(error) })
          }
          await delay(100)
        }
        continue
      }

      const items = await res.json() as MercadoLivreItemWrapper[]
      for (const wrapper of items) {
        const item = unwrapItem(wrapper)
        if (!item?.id) continue
        inventoryRows.push(parseItem(workspace_id, item))
      }

      await delay(300)
    }

    logIntegration('ml_items_sync_log', { provider: 'mercadolivre', message: `ml_items_sync_log` })

    // Step 3: Upsert into ml_inventory
    let totalSynced = 0
    if (inventoryRows.length > 0) {
      for (let i = 0; i < inventoryRows.length; i += 200) {
        const batch = inventoryRows.slice(i, i + 200)
        const { error: upsertErr } = await createAdminClient()
          .from('ml_inventory')
          .upsert(batch, { onConflict: 'workspace_id,item_id' })
        if (upsertErr) {
          logIntegration('ml_items_sync_error', { level: 'error', provider: 'mercadolivre', message: `ml_items_sync_error` })
        } else {
          totalSynced += batch.length
        }
      }
    }

    // Update last_inventory_sync timestamp
    await createAdminClient()
      .from('workspace_integrations')
      .update({
        metadata: { ...metadata, last_inventory_sync: new Date().toISOString() },
      })
      .eq('workspace_id', workspace_id)
      .eq('provider', 'mercadolivre')

    logIntegration('ml_items_sync_log', { provider: 'mercadolivre', message: `ml_items_sync_log` })

    return NextResponse.json({
      synced: totalSynced,
      total_found: allItemIds.length,
    })
  } catch (error: unknown) {
    const message = getErrorMessage(error)
    logIntegration('ml_items_sync_error', { level: 'error', provider: 'mercadolivre', message: `ml_items_sync_error` })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

function parseItem(
  workspace_id: string,
  item: MercadoLivreItem,
): AppDatabase['public']['Tables']['ml_inventory']['Insert'] {
  // Extract SKU from attributes array
  const skuAttr = (item.attributes || []).find((attribute) => attribute.id === 'SELLER_SKU')
  const sku = skuAttr?.value_name || item.seller_sku || null

  return {
    workspace_id,
    item_id: String(item.id),
    sku,
    title: (item.title || '').slice(0, 500),
    available_qty: Number(item.available_quantity || 0),
    total_qty: Number(item.initial_quantity || item.available_quantity || 0),
    sold_qty: Number(item.sold_quantity || 0),
    price: Number(item.price || 0),
    inventory_id: item.inventory_id != null ? String(item.inventory_id) : null,
    logistic_type: item.shipping?.logistic_type || null,
    health: item.health != null ? Number(item.health) : null,
    listing_type_id: item.listing_type_id || null,
    thumbnail: item.thumbnail || null,
    updated_at: new Date().toISOString(),
  }
}
