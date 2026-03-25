"use client"

import { useState, useEffect, useCallback, Suspense } from 'react'
import PostCard from '@/components/social/PostCard'
import PostDetailModal from '@/components/social/PostDetailModal'
import MentionsFilters from '@/components/social/MentionsFilters'
import MentionStatsBar from '@/components/social/MentionStatsBar'
import { useWorkspaceContext } from '@/lib/workspace-context'
import type { Mention } from '@/lib/social-listening/types'

function MentionsContent() {
  const [mentions, setMentions] = useState<Mention[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Mention | null>(null)
  const [typeFilter, setTypeFilter] = useState('')
  const [sentimentFilter, setSentimentFilter] = useState('')

  const { workspaceId } = useWorkspaceContext()

  const load = useCallback(async () => {
    if (!workspaceId) return
    setLoading(true)
    const params = new URLSearchParams({ workspace_id: workspaceId, limit: '30' })
    if (typeFilter) params.set('mention_type', typeFilter)
    if (sentimentFilter) params.set('sentiment', sentimentFilter)

    try {
      const res = await fetch(`/api/social/mentions?${params}`)
      const json = await res.json()
      setMentions(json.mentions ?? [])
      setTotal(json.total ?? 0)
    } catch { /* ignore */ }
    setLoading(false)
  }, [workspaceId, typeFilter, sentimentFilter])

  useEffect(() => { void load() }, [load]) // eslint-disable-line react-hooks/set-state-in-effect

  return (
    <div className="space-y-6">
      {/* Stats KPI bar */}
      <MentionStatsBar workspaceId={workspaceId} />

      <div className="flex gap-6">
        {/* Filters sidebar */}
        <MentionsFilters
          typeFilter={typeFilter}
          sentimentFilter={sentimentFilter}
          onTypeChange={setTypeFilter}
          onSentimentChange={setSentimentFilter}
          onClear={() => { setTypeFilter(''); setSentimentFilter('') }}
        />

        {/* Main content */}
        <div className="flex-1 space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold text-text-primary">Menções</h1>
            <div className="flex items-center gap-3">
              {(typeFilter || sentimentFilter) && (
                <span className="text-[10px] text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded">
                  Filtrado
                </span>
              )}
              <span className="text-xs text-text-muted">{total} resultado{total !== 1 ? 's' : ''}</span>
            </div>
          </div>

          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="aspect-square bg-bg-surface border border-border rounded-xl animate-pulse" />
              ))}
            </div>
          ) : mentions.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <div className="text-4xl">🔍</div>
              <p className="text-text-primary font-medium">
                {typeFilter || sentimentFilter ? 'Nenhuma menção com esses filtros.' : 'Nenhuma menção encontrada.'}
              </p>
              <p className="text-xs text-text-muted max-w-sm mx-auto">
                {typeFilter || sentimentFilter
                  ? 'Tente ajustar os filtros ou limpar para ver todas as menções.'
                  : 'Configure watchlists com keywords e creators, depois execute o scan para capturar menções automaticamente.'}
              </p>
              {(typeFilter || sentimentFilter) && (
                <button
                  onClick={() => { setTypeFilter(''); setSentimentFilter('') }}
                  className="text-xs text-indigo-400 hover:underline"
                >
                  Limpar filtros
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {mentions.map((m) => (
                <PostCard
                  key={m.id}
                  id={m.id}
                  thumbnail_url={m.thumbnail_url}
                  caption={m.caption}
                  username={m.username}
                  mention_type={m.mention_type}
                  sentiment={m.sentiment}
                  platform={m.platform}
                  timestamp={m.timestamp}
                  like_count={m.like_count}
                  comments_count={m.comments_count}
                  onClick={() => setSelected(m)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <PostDetailModal mention={selected} onClose={() => setSelected(null)} />
    </div>
  )
}

export default function MentionsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-text-muted py-4">Carregando menções...</p>}>
      <MentionsContent />
    </Suspense>
  )
}
