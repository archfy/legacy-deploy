'use client'

import Image, { type ImageLoader } from 'next/image'
import { formatBRL } from '@/lib/marketplaces/utils'
import type { DataHealth } from '@/lib/marketplaces/types'
import DataQualityBanner from './DataQualityBanner'
import type { InventorySummary, InventoryItem, GroupedInventoryItem, SortKey, SortDir } from './marketplace-ui-types'
import { KPICard, SortableHeader, ListingTypeBadge, HealthBar } from './MarketplaceComponents'

const passthroughImageLoader: ImageLoader = ({ src }) => src

export type MlEstoqueViewProps = {
  inventoryItems: InventoryItem[]
  inventoryLoading: boolean
  inventorySyncing: boolean
  syncMsg: { type: 'success' | 'error'; text: string } | null
  handleInventorySync: () => void
  groupedInventory: GroupedInventoryItem[]
  inventorySort: { key: SortKey; dir: SortDir }
  toggleSort: (k: SortKey) => void
  inventory: InventorySummary
  invTotalSkus: number
  invFulfillment: number
  invTotalStock: number
  invTotalSold: number
  invCritical: number
  invZero: number
  invLowHealth: number
  inventoryHealth?: DataHealth | null
  fetchError?: string | null
}

export default function MlEstoqueView(props: MlEstoqueViewProps) {
  const {
    inventoryLoading, inventorySyncing, syncMsg, handleInventorySync,
    groupedInventory, inventorySort, toggleSort,
    invTotalSkus, invFulfillment, invTotalStock, invTotalSold,
    invCritical, invZero, invLowHealth, inventoryHealth, fetchError,
  } = props

  return (
    <>
      {/* Sync button */}
      <div className="flex items-center gap-2">
        {inventoryLoading && <span className="text-xs text-text-muted">Carregando...</span>}
        {syncMsg && (
          <span className={`text-xs ${syncMsg.type === 'success' ? 'text-success' : 'text-error'}`}>
            {syncMsg.text}
          </span>
        )}
        <button onClick={handleInventorySync} disabled={inventorySyncing}
          className="px-3 py-1.5 text-sm rounded-lg border border-border text-text-secondary hover:bg-bg-hover transition-colors disabled:opacity-50">
          {inventorySyncing ? 'Sincronizando...' : 'Sincronizar Estoque'}
        </button>
        {inventoryHealth && (
          <span className={`text-[10px] px-2 py-0.5 rounded-full border ${
            inventoryHealth === 'fresh' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
            : inventoryHealth === 'stale' ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
            : 'bg-bg-surface text-text-muted border-border'
          }`}>
            {inventoryHealth === 'fresh' ? 'Dados atualizados' : inventoryHealth === 'stale' ? 'Dados desatualizados' : 'Sem dados'}
          </span>
        )}
      </div>

      {/* Fetch error banner */}
      {fetchError && (
        <div className="bg-red-500/8 border border-red-500/25 rounded-lg px-4 py-2.5 flex items-center gap-2">
          <span className="text-red-400 text-sm">✕</span>
          <p className="text-red-400 text-xs">{fetchError}</p>
        </div>
      )}

      {/* Health-driven guidance banner */}
      <DataQualityBanner health={inventoryHealth} subdomain="estoque" onSync={handleInventorySync} syncing={inventorySyncing} />

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KPICard label="Total SKUs" value={invTotalSkus.toLocaleString('pt-BR')} />
        <KPICard label="Full (Fulfillment)" value={invFulfillment.toLocaleString('pt-BR')} />
        <KPICard label="Estoque Disponível" value={invTotalStock.toLocaleString('pt-BR')} />
        <KPICard label="Total Vendidos" value={invTotalSold.toLocaleString('pt-BR')} />
      </div>

      {/* Alert Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {invCritical > 0 && (
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-3 text-center">
            <p className="text-xs text-yellow-400 font-medium">Estoque Crítico (&lt;5)</p>
            <p className="text-2xl font-bold text-yellow-400">{invCritical}</p>
          </div>
        )}
        {invZero > 0 && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-center">
            <p className="text-xs text-red-400 font-medium">Sem Estoque</p>
            <p className="text-2xl font-bold text-red-400">{invZero}</p>
          </div>
        )}
        {invLowHealth > 0 && (
          <div className="bg-orange-500/10 border border-orange-500/30 rounded-xl p-3 text-center">
            <p className="text-xs text-orange-400 font-medium">Saúde Baixa (&lt;60%)</p>
            <p className="text-2xl font-bold text-orange-400">{invLowHealth}</p>
          </div>
        )}
      </div>

      {/* SKUs Table */}
      {groupedInventory.length > 0 ? (
        <div className="bg-bg-card border border-border rounded-xl p-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-text-muted text-left">
                <th className="pb-2 pr-2 w-[52px]"></th>
                <SortableHeader label="SKU" sortKey="sku" current={inventorySort} onSort={toggleSort} />
                <SortableHeader label="Produto" sortKey="title" current={inventorySort} onSort={toggleSort} />
                <SortableHeader label="Estoque" sortKey="available_qty" current={inventorySort} onSort={toggleSort} align="right" />
                <SortableHeader label="Vendas" sortKey="sold_qty" current={inventorySort} onSort={toggleSort} align="right" />
                <SortableHeader label="Preço" sortKey="price" current={inventorySort} onSort={toggleSort} align="right" />
                <th className="pb-2 pr-2 text-xs font-medium text-center">Tipo</th>
                <SortableHeader label="Saúde" sortKey="health" current={inventorySort} onSort={toggleSort} align="center" />
                <th className="pb-2 text-xs font-medium text-center">Full</th>
              </tr>
            </thead>
            <tbody>
              {groupedInventory.map((item) => (
                <tr key={item.item_id} className="border-t border-border/30">
                  {/* Thumbnail */}
                  <td className="py-2 pr-2">
                    {item.thumbnail ? (
                      <Image loader={passthroughImageLoader} src={item.thumbnail} alt="" width={40} height={40}
                        className="rounded border border-border object-cover" unoptimized />
                    ) : <div className="w-10 h-10 bg-bg-surface rounded border border-border" />}
                  </td>
                  {/* SKU */}
                  <td className="py-2 pr-2 text-xs text-text-muted font-mono whitespace-nowrap">
                    {item.sku || '—'}
                  </td>
                  {/* Produto */}
                  <td className="py-2 pr-2 text-text-primary truncate max-w-[200px]">{item.title}</td>
                  {/* Estoque */}
                  <td className={`py-2 pr-2 text-right font-medium ${
                    item.available_qty === 0 ? 'text-red-400' : item.available_qty < 5 ? 'text-yellow-400' : 'text-text-primary'
                  }`}>
                    {item.available_qty}
                  </td>
                  {/* Vendas */}
                  <td className="py-2 pr-2 text-right text-text-secondary">{item.sold_qty}</td>
                  {/* Preço */}
                  <td className="py-2 pr-2 text-right text-text-secondary">{formatBRL(item.price)}</td>
                  {/* Tipo */}
                  <td className="py-2 pr-2 text-center"><ListingTypeBadge type={item.listing_type_id} /></td>
                  {/* Health */}
                  <td className="py-2 pr-2">{item.health != null ? <HealthBar value={item.health} /> : <span className="text-text-muted text-xs">—</span>}</td>
                  {/* Fulfillment */}
                  <td className="py-2 text-center">
                    {item.logistic_type === 'fulfillment' ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">Full</span>
                    ) : (
                      <span className="text-text-muted text-xs">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-bg-card border border-border rounded-xl p-6 text-center text-text-muted text-sm">
          {inventoryLoading ? 'Carregando...' : 'Nenhum item encontrado. Clique em "Sincronizar Estoque" para importar.'}
        </div>
      )}
    </>
  )
}
