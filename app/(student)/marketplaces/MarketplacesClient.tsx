'use client'

import { useState, useEffect, useCallback, useRef, useEffectEvent } from 'react'
import { getAllMarketplaces } from '@/lib/marketplaces/marketplace-registry'

import { getConsolidatedDateRange } from '@/lib/marketplaces/utils'
import { logMarketplace } from '@/lib/marketplaces/observability'
import type { DataHealth } from '@/lib/marketplaces/types'
import type {
  Metrics, ManualCosts, TopProduct, Claim, InventorySummary,
  InventoryItem, Tab, MlSubTab, SortKey, SortDir, Period,

} from './marketplace-ui-types'
import { EMPTY_METRICS, EMPTY_MANUAL } from './marketplace-ui-types'
import MlVendasView from './MlVendasView'
import MlEstoqueView from './MlEstoqueView'

const TABS: { id: Tab; name: string; color: string; textColor: string; icon: string; enabled: boolean }[] =
  getAllMarketplaces().map((m) => ({
    id: m.id,
    name: m.display_name,
    color: m.ui.color,
    textColor: m.ui.text_color,
    icon: m.ui.icon,
    enabled: m.data_mode === 'auto',
  }))

// Period logic: uses shared getConsolidatedDateRange from lib/marketplaces/utils.ts

export default function MarketplacesClient({
  workspaceId,
  claims,
  inventory,
  isConnected,
  initialHealth,
}: {
  workspaceId: string
  claims: Claim[]
  inventory: InventorySummary
  isConnected: boolean
  initialHealth?: { status: DataHealth; completeness: number } | null
}) {
  const [activeTab, setActiveTab] = useState<Tab>('mercadolivre')
  const [mlSubTab, setMlSubTab] = useState<MlSubTab>('vendas')
  const [period, setPeriod] = useState<Period>('mes_atual')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [appliedFrom, setAppliedFrom] = useState('')
  const [appliedTo, setAppliedTo] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [metrics, setMetrics] = useState<Metrics>(EMPTY_METRICS)
  const [manualCosts, setManualCosts] = useState<ManualCosts>(EMPTY_MANUAL)
  const [topProducts, setTopProducts] = useState<TopProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([])
  const [inventoryLoading, setInventoryLoading] = useState(false)
  const [inventorySyncing, setInventorySyncing] = useState(false)
  const [inventorySort, setInventorySort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'available_qty', dir: 'asc' })
  const [ordersHealth, setOrdersHealth] = useState<DataHealth | null>(initialHealth?.status ?? null)
  const [inventoryHealth, setInventoryHealth] = useState<DataHealth | null>(initialHealth?.status ?? null)

  // Current date range ref for manual cost saves
  const currentRangeRef = useRef<{ date_from: string; date_to: string }>({ date_from: '', date_to: '' })

  const fetchData = useCallback(async (p: Period, cFrom?: string, cTo?: string) => {
    setLoading(true)
    setFetchError(null)
    try {
      const range = getConsolidatedDateRange(p, cFrom, cTo)
      currentRangeRef.current = range

      const [ordersRes, manualRes] = await Promise.all([
        fetch('/api/marketplaces/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workspace_id: workspaceId, ...range }),
        }),
        fetch(`/api/marketplaces/manual-costs?workspace_id=${workspaceId}&date_from=${range.date_from}&date_to=${range.date_to}`),
      ])

      const ordersData = await ordersRes.json()
      const manualData = await manualRes.json()

      if (ordersData.error) {
        logMarketplace('orders_fetch_error', { level: 'error', workspace_id: workspaceId, message: String(ordersData.error) })
        setFetchError(ordersData.error || 'Erro ao carregar pedidos.')
        setMetrics(EMPTY_METRICS)
        setTopProducts([])
      } else {
        setMetrics(ordersData.metrics ?? EMPTY_METRICS)
        setTopProducts(ordersData.top_products ?? [])
        if (ordersData.health) setOrdersHealth(ordersData.health)
      }

      if (!manualData.error) {
        setManualCosts({
          ml_ads_cost: manualData.ml_ads_cost ?? 0,
          ml_fulfillment_cost: manualData.ml_fulfillment_cost ?? 0,
          ml_return_fee: manualData.ml_return_fee ?? 0,
          ml_other_fees: manualData.ml_other_fees ?? 0,
        })
      }
    } catch (err) {
      logMarketplace('data_fetch_error', { level: 'error', workspace_id: workspaceId, message: String(err) })
      setFetchError('Erro de conexão ao carregar dados. Tente novamente.')
    }
    setLoading(false)
  }, [workspaceId])

  const syncPeriodData = useEffectEvent((selectedPeriod: Period, from?: string, to?: string) => {
    void fetchData(selectedPeriod, from, to)
  })

  useEffect(() => {
    if (!isConnected) return
    // Health-driven decision: always fetch on mount (data may be stale from server-side initial assessment)
    if (period === 'custom') {
      if (appliedFrom && appliedTo) syncPeriodData(period, appliedFrom, appliedTo)
    } else {
      syncPeriodData(period)
    }
  }, [period, appliedFrom, appliedTo, isConnected])

  // Health-driven decision: log when initial server assessment indicates stale/empty data
  useEffect(() => {
    if (initialHealth?.status === 'stale' || initialHealth?.status === 'empty') {
      logMarketplace('health_driven_refresh', { workspace_id: workspaceId, message: `Initial health=${initialHealth.status}, triggering refresh` })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleSync() {
    setSyncing(true); setSyncMsg(null)
    try {
      const res = await fetch('/api/integrations/mercadolivre/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId }),
      })
      const data = await res.json()
      if (data.error) setSyncMsg({ type: 'error', text: data.error })
      else {
        setSyncMsg({ type: 'success', text: `${data.synced} pedidos sincronizados!` })
        logMarketplace('ml_sync_success', { marketplace: 'mercadolivre', workspace_id: workspaceId, data: { synced: data.synced } })
        fetchData(period, appliedFrom, appliedTo)
      }
    } catch {
      setSyncMsg({ type: 'error', text: 'Erro ao sincronizar.' })
      logMarketplace('ml_sync_error', { level: 'error', marketplace: 'mercadolivre', workspace_id: workspaceId, message: 'Network error' })
    }
    setSyncing(false)
  }

  async function saveManualCost(field: keyof ManualCosts, value: number) {
    const range = currentRangeRef.current
    const month = range.date_from.slice(0, 7) + '-01'
    const body = { workspace_id: workspaceId, month, ...manualCosts, [field]: value }

    try {
      const res = await fetch('/api/marketplaces/manual-costs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (data.error) {
        logMarketplace('manual_costs_save_error', { level: 'error', workspace_id: workspaceId, message: String(data.error) })
        return
      }
      setManualCosts(prev => ({ ...prev, [field]: value }))
      logMarketplace('manual_cost_field_saved', { marketplace: 'mercadolivre', workspace_id: workspaceId, data: { field, value } })
      setToast('Salvo!')
      setTimeout(() => setToast(null), 2000)
    } catch (err) {
      logMarketplace('manual_costs_save_error', { level: 'error', workspace_id: workspaceId, message: String(err) })
    }
  }

  const fetchInventory = useCallback(async () => {
    setInventoryLoading(true)
    try {
      const res = await fetch(`/api/marketplaces/inventory?workspace_id=${workspaceId}`)
      const data = await res.json()
      if (!data.error) {
        setInventoryItems(data.items || [])
        if (data.health) setInventoryHealth(data.health)
      }
    } catch (err) {
      logMarketplace('inventory_fetch_error', { level: 'error', workspace_id: workspaceId, message: String(err) })
      setFetchError('Erro ao carregar estoque. Tente novamente.')
    }
    setInventoryLoading(false)
  }, [workspaceId])

  const syncInventory = useEffectEvent(() => {
    void fetchInventory()
  })

  useEffect(() => {
    if (isConnected && mlSubTab === 'estoque' && inventoryItems.length === 0) {
      syncInventory()
    }
  }, [mlSubTab, isConnected, inventoryItems.length])

  async function handleInventorySync() {
    setInventorySyncing(true); setSyncMsg(null)
    try {
      const res = await fetch('/api/integrations/mercadolivre/items-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId }),
      })
      const data = await res.json()
      if (data.error) {
        setSyncMsg({ type: 'error', text: data.error })
      } else {
        setSyncMsg({ type: 'success', text: `${data.synced} SKUs sincronizados!` })
        logMarketplace('inventory_sync_success', { marketplace: 'mercadolivre', workspace_id: workspaceId, data: { synced: data.synced } })
        fetchInventory()
      }
    } catch {
      setSyncMsg({ type: 'error', text: 'Erro ao sincronizar estoque.' })
      logMarketplace('inventory_sync_error', { level: 'error', marketplace: 'mercadolivre', workspace_id: workspaceId, message: 'Network error' })
    }
    setInventorySyncing(false)
  }

  // Computed values
  const totalManualCosts = manualCosts.ml_ads_cost + manualCosts.ml_fulfillment_cost + manualCosts.ml_return_fee + manualCosts.ml_other_fees
  const totalAutoFees = metrics.total_fees
  const totalAllCosts = totalAutoFees + totalManualCosts
  const vendasLiquidas = metrics.total_revenue - totalAllCosts
  const hasManualCosts = totalManualCosts > 0
  const margin = metrics.total_revenue > 0 ? (vendasLiquidas / metrics.total_revenue) * 100 : 0

  // Inventory computed: group by inventory_id, sort
  const groupedInventory = (() => {
    const groups = new Map<string, InventoryItem[]>()
    for (const item of inventoryItems) {
      const key = item.inventory_id || item.item_id
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(item)
    }
    const rows: (InventoryItem & { _group_count: number; _group_items: InventoryItem[] })[] = []
    for (const [, items] of groups) {
      const primary = items[0]
      rows.push({
        ...primary,
        sold_qty: items.reduce((s, i) => s + i.sold_qty, 0),
        _group_count: items.length,
        _group_items: items,
      })
    }
    // Sort
    rows.sort((a, b) => {
      const k = inventorySort.key
      const av = k === 'title' || k === 'sku' ? (a[k] || '').toLowerCase() : Number(a[k] ?? 0)
      const bv = k === 'title' || k === 'sku' ? (b[k] || '').toLowerCase() : Number(b[k] ?? 0)
      if (av < bv) return inventorySort.dir === 'asc' ? -1 : 1
      if (av > bv) return inventorySort.dir === 'asc' ? 1 : -1
      return 0
    })
    return rows
  })()

  const invTotalSkus = groupedInventory.length || inventory.total_items
  const invFulfillment = groupedInventory.filter(i => i.logistic_type === 'fulfillment').length
  const invTotalStock = groupedInventory.length
    ? groupedInventory.reduce((s, i) => s + i.available_qty, 0)
    : inventory.total_stock
  const invTotalSold = groupedInventory.reduce((s, i) => s + i.sold_qty, 0)
  const invCritical = groupedInventory.filter(i => i.available_qty > 0 && i.available_qty < 5).length
  const invZero = groupedInventory.filter(i => i.available_qty === 0).length
  const invLowHealth = groupedInventory.filter(i => i.health != null && i.health < 0.6).length

  function toggleSort(key: SortKey) {
    setInventorySort(prev =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'available_qty' ? 'asc' : 'desc' }
    )
  }

  const tab = TABS.find((t) => t.id === activeTab)!

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-lg animate-fade-in">
          {toast}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => t.enabled && setActiveTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === t.id
                ? 'bg-bg-surface text-text-primary border border-border'
                : t.enabled
                  ? 'text-text-muted hover:text-text-secondary hover:bg-bg-card'
                  : 'text-text-muted/50 cursor-not-allowed'
            }`}
            disabled={!t.enabled}
          >
            <span
              className="w-6 h-6 rounded flex items-center justify-center text-xs font-bold"
              style={{ backgroundColor: t.color, color: t.textColor }}
            >
              {t.icon}
            </span>
            {t.name}
            {!t.enabled && <span className="text-[10px] bg-bg-surface px-1.5 py-0.5 rounded-full border border-border">Em breve</span>}
          </button>
        ))}
      </div>

      {/* ML Tab Content */}
      {activeTab === 'mercadolivre' && (
        <>
          {!isConnected ? (
            <div className="bg-bg-card border border-border rounded-xl p-12 text-center">
              <div className="w-16 h-16 rounded-xl flex items-center justify-center font-bold text-2xl mx-auto mb-4"
                style={{ backgroundColor: '#FFE600', color: '#2D3277' }}>ML</div>
              <h3 className="text-lg font-semibold text-text-primary mb-2">Mercado Livre não conectado</h3>
              <p className="text-text-muted text-sm mb-4">
                Conecte sua conta na página de <a href="/integracoes" className="text-brand-gold hover:underline">Integrações</a> para visualizar métricas.
              </p>
            </div>
          ) : (
            <>
              {/* ML Sub-tabs */}
              <div className="flex gap-1 border-b border-border pb-0">
                <button
                  onClick={() => setMlSubTab('vendas')}
                  className={`px-4 py-2 text-sm font-medium transition-colors rounded-t-lg ${
                    mlSubTab === 'vendas'
                      ? 'text-brand-gold border-b-2 border-brand-gold bg-bg-card'
                      : 'text-text-muted hover:text-text-secondary'
                  }`}
                >
                  Vendas
                </button>
                <button
                  onClick={() => setMlSubTab('estoque')}
                  className={`px-4 py-2 text-sm font-medium transition-colors rounded-t-lg ${
                    mlSubTab === 'estoque'
                      ? 'text-brand-gold border-b-2 border-brand-gold bg-bg-card'
                      : 'text-text-muted hover:text-text-secondary'
                  }`}
                >
                  Estoque &amp; SKUs
                </button>
              </div>

              {mlSubTab === 'vendas' ? (
                <MlVendasView
                  period={period} setPeriod={setPeriod}
                  customFrom={customFrom} customTo={customTo}
                  setCustomFrom={setCustomFrom} setCustomTo={setCustomTo}
                  appliedFrom={appliedFrom} appliedTo={appliedTo}
                  setAppliedFrom={setAppliedFrom} setAppliedTo={setAppliedTo}
                  syncing={syncing} syncMsg={syncMsg} handleSync={handleSync}
                  loading={loading}
                  metrics={metrics} manualCosts={manualCosts} saveManualCost={saveManualCost}
                  topProducts={topProducts} claims={claims}
                  totalManualCosts={totalManualCosts} totalAutoFees={totalAutoFees}
                  totalAllCosts={totalAllCosts} vendasLiquidas={vendasLiquidas}
                  hasManualCosts={hasManualCosts} margin={margin}
                  ordersHealth={ordersHealth}
                  fetchError={fetchError}
                />
              ) : (
                <MlEstoqueView
                  inventoryItems={inventoryItems}
                  inventoryLoading={inventoryLoading}
                  inventorySyncing={inventorySyncing}
                  syncMsg={syncMsg}
                  handleInventorySync={handleInventorySync}
                  groupedInventory={groupedInventory}
                  inventorySort={inventorySort}
                  toggleSort={toggleSort}
                  inventory={inventory}
                  invTotalSkus={invTotalSkus}
                  invFulfillment={invFulfillment}
                  invTotalStock={invTotalStock}
                  invTotalSold={invTotalSold}
                  invCritical={invCritical}
                  invZero={invZero}
                  invLowHealth={invLowHealth}
                  inventoryHealth={inventoryHealth}
                  fetchError={fetchError}
                />
              )}
            </>
          )}
        </>
      )}

      {/* Other tabs */}
      {activeTab !== 'mercadolivre' && (
        <div className="bg-bg-card border border-border rounded-xl p-12 text-center">
          <div className="w-16 h-16 rounded-xl flex items-center justify-center font-bold text-2xl mx-auto mb-4"
            style={{ backgroundColor: tab.color, color: tab.textColor }}>{tab.icon}</div>
          <h3 className="text-lg font-semibold text-text-primary mb-2">{tab.name}</h3>
          <p className="text-text-muted text-sm">Integração em breve.</p>
        </div>
      )}
    </div>
  )
}
