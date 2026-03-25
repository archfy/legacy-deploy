"use client"

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import CreatorHealthBadge from '@/components/creators/CreatorHealthBadge'
import { useRankedCreators } from '@/lib/hooks/useRankedCreators'
import { useWorkspaceContext } from '@/lib/workspace-context'

const TIER_FILTER_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'excellent', label: 'Excelente' },
  { value: 'good', label: 'Bom' },
  { value: 'average', label: 'Médio' },
  { value: 'poor', label: 'Baixo' },
]

function SuperCreatorsContent() {
  const router = useRouter()
  const [tierFilter, setTierFilter] = useState('')

  const { workspaceId } = useWorkspaceContext()

  const { ranked, loading } = useRankedCreators(workspaceId)

  const filtered = tierFilter ? ranked.filter(r => r.tier === tierFilter) : ranked

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">⭐ Super Creators</h1>
          <p className="text-sm text-gray-500 mt-0.5">Ranking por health score — top creators do workspace</p>
        </div>
        <button type="button" onClick={() => router.push(`/creators?workspace_id=${workspaceId}`)} className="text-sm text-blue-600 hover:underline">
          ← Voltar para creators
        </button>
      </div>

      <div className="flex gap-1">
        {TIER_FILTER_OPTIONS.map(opt => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setTierFilter(opt.value)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              tierFilter === opt.value ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-gray-500 py-4">Carregando ranking...</p>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-gray-500 text-sm">
          Nenhum creator com health score computado. Compute health scores primeiro.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((r, idx) => {
            const c = r.creator_profiles
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => router.push(`/creators/${c.id}?workspace_id=${workspaceId}`)}
                className="w-full text-left rounded-xl border border-gray-200 bg-white p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex items-center gap-4">
                  <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${
                    idx === 0 ? 'bg-yellow-100 text-yellow-800' :
                    idx === 1 ? 'bg-gray-100 text-gray-700' :
                    idx === 2 ? 'bg-orange-100 text-orange-700' :
                    'bg-gray-50 text-gray-500'
                  }`}>
                    #{idx + 1}
                  </div>

                  <div className="relative flex-shrink-0 w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden">
                    {c.avatar_url ? (
                      <Image src={c.avatar_url} alt={c.canonical_name} fill className="object-cover" />
                    ) : (
                      <span className="text-sm">{c.canonical_name.charAt(0).toUpperCase()}</span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-gray-900 truncate">{c.display_name ?? c.canonical_name}</h3>
                      <CreatorHealthBadge score={r.score} tier={r.tier} />
                    </div>
                    <p className="text-xs text-gray-500">@{c.primary_handle} · {c.primary_platform}</p>
                  </div>

                  <div className="flex-shrink-0 text-right">
                    <p className="text-2xl font-bold text-gray-900 tabular-nums">{r.score}</p>
                  </div>
                </div>

                {r.signals_json && (
                  <div className="mt-2 flex gap-2 flex-wrap pl-24">
                    {Object.entries(r.signals_json).map(([key, val]) => (
                      <span key={key} className={`px-2 py-0.5 rounded text-xs ${
                        val >= 70 ? 'bg-emerald-50 text-emerald-700' :
                        val >= 40 ? 'bg-yellow-50 text-yellow-700' :
                        'bg-red-50 text-red-700'
                      }`}>
                        {key.replace(/_/g, ' ')}: {val}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function SuperCreatorsPage() {
  return <SuperCreatorsContent />
}
