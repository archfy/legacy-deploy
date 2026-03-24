'use client'
import { useState } from 'react'
import type { Integration } from '@/lib/performance/dashboard'
import { logPerformance } from '@/lib/performance/observability'

type SyncStatus = 'idle' | 'syncing' | 'success' | 'error'
type Source = { key: string; label: string; provider: string; connected: boolean; status: SyncStatus; error?: string; isWebhook?: boolean }

export function SyncModal({ workspaceId, integrations, onClose, onSyncComplete }: {
  workspaceId: string; integrations: Integration[]; onClose: () => void; onSyncComplete: () => void
}) {
  const sources: Source[] = [
    { key: 'meta', label: 'Meta Ads', provider: 'meta_ads', connected: integrations.some(i => i.provider === 'meta_ads' && i.is_active), status: 'idle' },
    { key: 'google', label: 'Google Ads', provider: 'google_ads', connected: integrations.some(i => i.provider === 'google_ads' && i.is_active), status: 'idle' },
    { key: 'shopify', label: 'Shopify', provider: 'shopify', connected: integrations.some(i => i.provider === 'shopify' && i.is_active), status: 'idle', isWebhook: true },
    { key: 'yampi', label: 'Yampi', provider: 'yampi', connected: integrations.some(i => i.provider === 'yampi' && i.is_active), status: 'idle' },
  ]
  const [selected, setSelected] = useState(new Set(sources.filter(s => s.connected && !s.isWebhook).map(s => s.key)))
  const [statuses, setStatuses] = useState<Record<string, SyncStatus>>({})

  function toggleSource(key: string) { setSelected(prev => { const n = new Set(prev); if (n.has(key)) n.delete(key); else n.add(key); return n }) }
  const anySyncing = Object.values(statuses).some(s => s === 'syncing')

  async function handleSync() {
    const endpoints: Record<string, string> = { meta: '/api/integrations/meta/sync', google: '/api/integrations/google-ads/sync', yampi: '/api/integrations/yampi/sync' }
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
    const since = new Date(); since.setDate(since.getDate() - 90)
    const dateFrom = since.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
    for (const key of selected) {
      const ep = endpoints[key]
      if (!ep) continue
      setStatuses(p => ({ ...p, [key]: 'syncing' }))
      try {
        const res = await fetch(ep, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ workspace_id: workspaceId, date_from: dateFrom, date_to: today }) })
        setStatuses(p => ({ ...p, [key]: res.ok ? 'success' : 'error' }))
      } catch { setStatuses(p => ({ ...p, [key]: 'error' })) }
    }
    logPerformance('performance_sync_modal_opened', { workspace_id: workspaceId })
    onSyncComplete()
  }

  function statusIcon(s: SyncStatus) {
    if (s === 'syncing') return <span className="w-4 h-4 border-2 border-brand-gold/40 border-t-brand-gold rounded-full animate-spin" />
    if (s === 'success') return <span className="text-green-400 text-sm">✓</span>
    if (s === 'error') return <span className="text-red-400 text-sm">✗</span>
    return null
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-bg-card border border-border rounded-xl p-6 w-full max-w-md shadow-2xl">
        <h3 className="font-sans text-text-primary font-semibold text-lg mb-1">Sincronizar Dados</h3>
        <p className="text-text-muted text-xs mb-5">Selecione as fontes para atualizar.</p>
        <div className="space-y-3">
          {sources.map(src => (
            <div key={src.key} className="flex items-center justify-between p-3 rounded-lg bg-bg-base border border-border">
              <div className="flex items-center gap-3">
                {!src.isWebhook && <input type="checkbox" checked={selected.has(src.key)} onChange={() => toggleSource(src.key)} disabled={!src.connected || anySyncing} className="accent-brand-gold w-4 h-4" />}
                <div>
                  <p className="text-text-primary text-sm font-medium">{src.label}</p>
                  {src.isWebhook ? <p className="text-text-muted text-[10px]">Atualiza via webhook</p> : !src.connected ? <p className="text-red-400/70 text-[10px]">Não conectado</p> : <p className="text-green-400/70 text-[10px]">Conectado</p>}
                </div>
              </div>
              {statusIcon(statuses[src.key] ?? 'idle')}
            </div>
          ))}
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 px-4 py-2 text-sm rounded-lg border border-border text-text-secondary hover:bg-bg-hover transition-colors cursor-pointer">Fechar</button>
          <button onClick={handleSync} disabled={selected.size === 0 || anySyncing} className="flex-1 px-4 py-2 text-sm rounded-lg bg-brand-gold text-bg-base font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-40">{anySyncing ? 'Sincronizando...' : 'Sincronizar'}</button>
        </div>
      </div>
    </div>
  )
}
