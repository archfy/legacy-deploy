"use client"

import WatchlistScanControls from '@/components/social/WatchlistScanControls'

import { useState, useEffect, Suspense } from 'react'
import { useWorkspaceContext } from '@/lib/workspace-context'

type Watchlist = {
  id: string; name: string; description: string; status: string
  keyword_count: number; creator_count: number
  keywords: Array<{ id: string; keyword: string; match_type: string }>
  creators: Array<{ id: string; creator_username: string }>
}

function WatchlistsContent() {
  const [watchlists, setWatchlists] = useState<Watchlist[]>([])
  const [loading, setLoading] = useState(true)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)

  const { workspaceId } = useWorkspaceContext()

  useEffect(() => {
    if (!workspaceId) return
    let cancelled = false
    const run = async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/social/watchlists?workspace_id=${workspaceId}`)
        const json = await res.json()
        if (!cancelled) setWatchlists(json.watchlists ?? [])
      } catch { /* ignore */ }
      if (!cancelled) setLoading(false)
    }
    void run()
    return () => { cancelled = true }
  }, [workspaceId])

  const reload = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/social/watchlists?workspace_id=${workspaceId}`)
      const json = await res.json()
      setWatchlists(json.watchlists ?? [])
    } catch { /* ignore */ }
    setLoading(false)
  }

  const handleCreate = async () => {
    if (!newName.trim() || creating) return
    setCreating(true)
    try {
      await fetch('/api/social/watchlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, name: newName.trim() }),
      })
      setNewName('')
      await reload()
    } catch { /* ignore */ }
    setCreating(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-text-primary">Watchlists</h1>
        <div className="flex items-center gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nome da watchlist..."
            className="px-3 py-1.5 rounded-lg border border-border bg-bg-surface text-sm text-text-primary"
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
          />
          <button
            onClick={handleCreate}
            disabled={creating || !newName.trim()}
            className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-50"
          >
            {creating ? 'Criando...' : 'Criar'}
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-text-muted">Carregando...</p>
      ) : watchlists.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-text-muted">Nenhuma watchlist criada.</p>
          <p className="text-xs text-text-muted mt-1">Crie uma watchlist para monitorar keywords, hashtags e creators.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {watchlists.map((wl) => (
            <div key={wl.id} className="rounded-xl border border-border bg-bg-surface p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-text-primary">{wl.name}</h3>
                <span className={`px-1.5 py-0.5 rounded text-[10px] ${wl.status === 'active' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-500/20 text-zinc-400'}`}>
                  {wl.status}
                </span>
              </div>
              {wl.description && <p className="text-xs text-text-secondary">{wl.description}</p>}
              <div className="flex items-center gap-3 text-xs text-text-muted">
                <span>{wl.keyword_count} keywords</span>
                <span>{wl.creator_count} creators</span>
              </div>
              {wl.keywords.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {wl.keywords.map((k) => (
                    <span key={k.id} className="px-1.5 py-0.5 rounded text-[10px] bg-indigo-500/10 text-indigo-400">
                      {k.keyword}
                    </span>
                  ))}
                </div>
              )}
              <WatchlistScanControls
                watchlistId={wl.id}
                workspaceId={workspaceId}
                lastScanAt={(wl as Record<string, unknown>).last_scan_at as string | null}
                lastScanStatus={(wl as Record<string, unknown>).last_scan_status as string | null}
                lastScanError={(wl as Record<string, unknown>).last_scan_error as string | null}
                mentionsCount={(wl as Record<string, unknown>).last_scan_mentions_count as number ?? 0}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function WatchlistsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-text-muted py-4">Carregando watchlists...</p>}>
      <WatchlistsContent />
    </Suspense>
  )
}
