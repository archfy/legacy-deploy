import { SYNCABLE_STATUSES } from '@/lib/integrations/status-model'
import type { ComponentProps } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { resolveWorkspace } from '@/lib/resolve-workspace'
import { isAutoMarketplaceConnected, fetchMlClaims, fetchInventorySummary } from '@/lib/marketplaces/db'
import { logMarketplace } from '@/lib/marketplaces/observability'
import { computeMarketplaceHealth } from '@/lib/marketplaces/health-model'
import MarketplacesClient from './MarketplacesClient'

export const metadata = { title: 'Marketplaces — BrandLegacy' }

export default async function MarketplacesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const resolvedWs = await resolveWorkspace(user.id)
  const workspaces = resolvedWs ? [{ id: resolvedWs.id, name: resolvedWs.name }] : []

  if (workspaces.length === 0) {
    return (
      <div className="animate-fade-in">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-text-primary">Marketplaces</h1>
          <p className="text-text-secondary mt-1">Dashboard de vendas nos marketplaces.</p>
        </div>
        <div className="bg-bg-card border border-border rounded-xl p-16 text-center">
          <p className="text-text-muted">Você ainda não está vinculado a um workspace.</p>
        </div>
      </div>
    )
  }

  const ws = workspaces[0]

  // Check if auto marketplace is connected — derived from db.ts (registry-driven)
  const isConnected = await isAutoMarketplaceConnected(ws.id, SYNCABLE_STATUSES)

  // Fetch claims and inventory via typed db helpers
  type MarketplacesClientProps = ComponentProps<typeof MarketplacesClient>
  let claims: MarketplacesClientProps['claims'] = []
  let inventory = { total_items: 0, total_stock: 0 }

  if (isConnected) {
    const [rawClaims, invSummary] = await Promise.all([
      fetchMlClaims(ws.id),
      fetchInventorySummary(ws.id),
    ])

    claims = rawClaims.map((claim) => ({
      claim_id: claim.claim_id,
      order_id: claim.order_id,
      type: claim.type || 'unknown',
      status: claim.status || 'unknown',
      reason: claim.reason || '',
      amount: Number(claim.amount || 0),
      created_at_ml: claim.created_at_ml,
    }))

    inventory = invSummary

    logMarketplace('page_loaded', {
      workspace_id: ws.id,
      message: `ML connected: ${claims.length} claims, ${inventory.total_items} items`,
      data: { claims: claims.length, items: inventory.total_items, stock: inventory.total_stock },
    })
  } else {
    logMarketplace('page_loaded', {
      workspace_id: ws.id,
      message: 'ML not connected',
    })
  }

  // Compute initial health for ML marketplace
  const initialHealth = isConnected
    ? computeMarketplaceHealth('mercadolivre', {
        orders: { lastUpdate: null, hasData: false }, // orders fetched client-side
        inventory: { lastUpdate: null, hasData: inventory.total_items > 0 },
        claims: { lastUpdate: null, hasData: claims.length > 0 },
        costs: { lastUpdate: null, hasData: false },
      })
    : null

  return (
    <div className="animate-fade-in">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-text-primary">Marketplaces</h1>
        <p className="text-text-secondary mt-1">
          Dashboard de vendas e métricas dos marketplaces.
        </p>
      </div>
      <MarketplacesClient
        workspaceId={ws.id}
        claims={claims}
        inventory={inventory}
        isConnected={isConnected}
        initialHealth={initialHealth}
      />
    </div>
  )
}
