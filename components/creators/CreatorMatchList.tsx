"use client"

import CreatorHealthBadge from './CreatorHealthBadge'

type MatchReason = {
  signal: string
  weight: number
  value: number
  detail: string
}

type Match = {
  id: string
  score: number
  reasons_json: MatchReason[]
  creator_profiles?: {
    id: string
    canonical_name: string
    primary_platform: string
    primary_handle: string
    display_name: string | null
    avatar_url: string | null
  }
}

type Props = {
  matches: Match[]
  loading?: boolean
  onCreatorClick?: (creatorId: string) => void
}

const SIGNAL_LABELS: Record<string, string> = {
  platform_compatible: 'Plataforma',
  category_compatible: 'Categorias',
  audience_fit: 'Audiência',
  health_score: 'Health Score',
  sentiment_recent: 'Sentimento',
  engagement: 'Engajamento',
  negative_alert_penalty: 'Alertas',
}

export default function CreatorMatchList({ matches, loading, onCreatorClick }: Props) {
  if (loading) {
    return <p className="text-sm text-gray-500 py-4">Calculando matches...</p>
  }

  if (matches.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500 text-sm">
        Nenhum match encontrado. Crie creators e compute os matches.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {matches.map((m, idx) => {
        const c = m.creator_profiles
        const tierFromScore = m.score >= 80 ? 'excellent' : m.score >= 60 ? 'good' : m.score >= 40 ? 'average' : 'poor'
        return (
          <div key={m.id} className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="flex items-start gap-3">
              {/* Rank */}
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-sm font-bold text-gray-700">
                {idx + 1}
              </div>

              {/* Creator info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="text-sm font-semibold text-gray-900 hover:text-blue-600 truncate"
                    onClick={() => c && onCreatorClick?.(c.id)}
                  >
                    {c?.display_name ?? c?.canonical_name ?? 'Creator'}
                  </button>
                  <CreatorHealthBadge score={m.score} tier={tierFromScore} />
                </div>
                {c && (
                  <p className="text-xs text-gray-500">@{c.primary_handle} · {c.primary_platform}</p>
                )}

                {/* Reasons */}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {m.reasons_json.map((r) => (
                    <span
                      key={r.signal}
                      title={r.detail}
                      className={`px-2 py-0.5 rounded-full text-xs ${
                        r.value >= 70 ? 'bg-emerald-50 text-emerald-700' :
                        r.value >= 40 ? 'bg-yellow-50 text-yellow-700' :
                        'bg-red-50 text-red-700'
                      }`}
                    >
                      {SIGNAL_LABELS[r.signal] ?? r.signal}: {r.value}
                    </span>
                  ))}
                </div>
              </div>

              {/* Score */}
              <div className="flex-shrink-0 text-right">
                <p className="text-2xl font-bold text-gray-900 tabular-nums">{m.score}</p>
                <p className="text-xs text-gray-500">score</p>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
