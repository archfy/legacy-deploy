"use client"

import { useState, useEffect, useCallback } from 'react'

type Stats = {
  total: number
  by_type: Record<string, number>
  by_sentiment: Record<string, number>
  period: string
}

type Props = {
  workspaceId: string
}

const SENTIMENT_COLORS: Record<string, string> = {
  positive: 'text-emerald-400',
  negative: 'text-red-400',
  neutral: 'text-zinc-400',
  unknown: 'text-zinc-500',
}

const TYPE_LABELS: Record<string, string> = {
  keyword: 'Keywords',
  brand: 'Marcas',
  creator: 'Creators',
  hashtag: 'Hashtags',
  tag: 'Tags',
}

export default function MentionStatsBar({ workspaceId }: Props) {
  const [stats, setStats] = useState<Stats | null>(null)
  const [period, setPeriod] = useState('30d')

  const load = useCallback(async () => {
    if (!workspaceId) return
    try {
      const res = await fetch(`/api/social/mentions/stats?workspace_id=${workspaceId}&period=${period}`)
      const json = await res.json()
      setStats(json)
    } catch { /* ignore */ }
  }, [workspaceId, period])

  useEffect(() => { void load() }, [load]) // eslint-disable-line react-hooks/set-state-in-effect

  if (!stats || stats.total === 0) return null

  return (
    <div className="space-y-3">
      {/* Period selector + total */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {['7d', '30d', '3m'].map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                period === p ? 'bg-indigo-600 text-white' : 'bg-bg-surface text-text-muted hover:text-text-primary'
              }`}
            >
              {p === '7d' ? '7 dias' : p === '30d' ? '30 dias' : '3 meses'}
            </button>
          ))}
        </div>
        <span className="text-lg font-bold text-text-primary">{stats.total}</span>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* By sentiment */}
        {Object.entries(stats.by_sentiment).map(([sentiment, count]) => (
          <div key={sentiment} className="bg-bg-surface border border-border rounded-lg p-3">
            <p className={`text-lg font-bold ${SENTIMENT_COLORS[sentiment] ?? 'text-text-primary'}`}>{count}</p>
            <p className="text-[10px] text-text-muted capitalize">{sentiment}</p>
          </div>
        ))}

        {/* By type (compact) */}
        {Object.entries(stats.by_type).map(([type, count]) => (
          <div key={type} className="bg-bg-surface border border-border rounded-lg p-3">
            <p className="text-lg font-bold text-indigo-400">{count}</p>
            <p className="text-[10px] text-text-muted">{TYPE_LABELS[type] ?? type}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
