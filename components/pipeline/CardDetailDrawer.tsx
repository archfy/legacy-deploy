"use client"

import { useState, useEffect, useRef } from 'react'
import { STAGES } from '@/lib/pipeline/contracts'
import { getStageInfo } from '@/lib/pipeline/stages'
import { getCardTypeInfo } from '@/lib/pipeline/card-types'

type Event = { id: string; event_type: string; from_stage: string | null; to_stage: string | null; created_at: string }
type AdFlag = { id: string; ad_platform: string; campaign_name: string | null; ad_name: string | null; status: string }
type Mention = { id: string; sentiment: string; engagement_count: number; published_at: string }
type RelatedCard = { id: string; stage: string; title: string; board_scope: string }
type Enriched = {
  profile: Record<string, unknown> | null
  health: { score: number; tier: string; signals: Record<string, unknown> } | null
  recent_mentions: Mention[]
  related_cards: RelatedCard[]
}
type Detail = {
  card: { id: string; title: string; subtitle: string | null; entity_type: string; entity_id: string; stage: string; priority: string; score: number; status: string; created_at: string }
  events: Event[]; ad_flags: AdFlag[]; enriched?: Enriched
}

type Props = { cardId: string; workspaceId: string; open: boolean; onClose: () => void; onMove?: (cardId: string, toStage: string) => void }

const TIER_COLORS: Record<string, string> = { excellent: 'bg-emerald-100 text-emerald-800', good: 'bg-blue-100 text-blue-800', average: 'bg-yellow-100 text-yellow-800', poor: 'bg-red-100 text-red-800' }
const SENTIMENT_COLORS: Record<string, string> = { positive: 'text-green-600', negative: 'text-red-600', neutral: 'text-gray-500' }

export default function CardDetailDrawer({ cardId, workspaceId, open, onClose, onMove }: Props) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [loading, setLoading] = useState(false)
  const cancelRef = useRef(false)

  useEffect(() => {
    if (!open || !cardId) return
    cancelRef.current = false

    fetch(`/api/pipeline/cards/${cardId}?workspace_id=${workspaceId}`)
      .then(r => r.json())
      .then(json => { if (!cancelRef.current) { setDetail(json.detail ?? null); setLoading(false) } })
      .catch(() => { if (!cancelRef.current) setLoading(false) })

    return () => { cancelRef.current = true }
  }, [open, cardId, workspaceId])

  if (!open) return null

  const card = detail?.card
  const enriched = detail?.enriched
  const typeInfo = card ? getCardTypeInfo(card.entity_type as Parameters<typeof getCardTypeInfo>[0]) : null
  const stageInfo = card ? getStageInfo(card.stage as Parameters<typeof getStageInfo>[0]) : null

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white shadow-xl overflow-y-auto">
        <div className="p-5 space-y-5">
          {/* Header */}
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-900">{loading ? 'Carregando...' : card?.title ?? 'Detalhe'}</h2>
            <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
          </div>

          {card && (
            <>
              {/* Identity */}
              <div className="space-y-2">
                <p className="text-sm text-gray-500">{typeInfo?.icon} {typeInfo?.label} · <span className="font-mono text-xs">{card.entity_id}</span></p>
                {card.subtitle && <p className="text-sm text-gray-600">{card.subtitle}</p>}
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">{stageInfo?.label}</span>
                  <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{card.priority}</span>
                  <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">score: {card.score}</span>
                  <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{card.status}</span>
                </div>
              </div>

              {/* Health (enriched from Creators block) */}
              {enriched?.health && (
                <div className="rounded-lg bg-gray-50 p-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Health Score</p>
                  <div className="flex items-center gap-3">
                    <span className="text-2xl font-bold tabular-nums">{enriched.health.score}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${TIER_COLORS[enriched.health.tier] ?? 'bg-gray-100'}`}>
                      {enriched.health.tier}
                    </span>
                  </div>
                  {enriched.health.signals && (
                    <div className="mt-2 grid grid-cols-3 gap-1">
                      {Object.entries(enriched.health.signals).map(([k, v]) => (
                        <div key={k} className="text-center">
                          <p className="text-sm font-bold tabular-nums">{v as number}</p>
                          <p className="text-xs text-gray-400 truncate">{k.replace(/_/g, ' ')}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Recent mentions (enriched from Social Listening) */}
              {enriched && enriched.recent_mentions.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Menções Recentes</p>
                  <div className="space-y-1">
                    {enriched.recent_mentions.map(m => (
                      <div key={m.id} className="flex items-center justify-between text-xs bg-gray-50 rounded p-2">
                        <span className={`font-medium ${SENTIMENT_COLORS[m.sentiment] ?? 'text-gray-500'}`}>{m.sentiment}</span>
                        <span className="text-gray-400">eng: {m.engagement_count}</span>
                        <span className="text-gray-400 tabular-nums">{new Date(m.published_at).toLocaleDateString('pt-BR')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Related cards on other boards */}
              {enriched && enriched.related_cards.length > 1 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Outros boards</p>
                  <div className="space-y-1">
                    {enriched.related_cards.filter(rc => rc.id !== card.id).map(rc => (
                      <div key={rc.id} className="text-xs bg-indigo-50 text-indigo-700 rounded p-2">
                        {rc.board_scope} · {getStageInfo(rc.stage as Parameters<typeof getStageInfo>[0]).label} · {rc.title}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Move actions */}
              {onMove && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Mover para</p>
                  <div className="flex flex-wrap gap-1">
                    {STAGES.filter(s => s !== card.stage).map(s => (
                      <button key={s} type="button" onClick={() => onMove(card.id, s)}
                        className="px-2.5 py-1 text-xs rounded-lg bg-gray-100 hover:bg-blue-100 text-gray-700 transition-colors">
                        {getStageInfo(s).label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Ad usage flags */}
              {detail!.ad_flags.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Uso em Anúncios</p>
                  {detail!.ad_flags.map(f => (
                    <div key={f.id} className="text-xs bg-yellow-50 rounded p-2 mb-1">
                      <span className="font-medium">{f.ad_platform}</span>
                      {f.campaign_name && <span> · {f.campaign_name}</span>}
                      {f.ad_name && <span> · {f.ad_name}</span>}
                      <span className={`ml-1 px-1.5 rounded ${f.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>{f.status}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Timeline */}
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Timeline</p>
                {detail!.events.length === 0 ? (
                  <p className="text-xs text-gray-400">Sem eventos.</p>
                ) : (
                  <div className="space-y-1.5">
                    {detail!.events.map(ev => (
                      <div key={ev.id} className="text-xs text-gray-600 flex gap-2 items-baseline">
                        <span className="text-gray-400 tabular-nums flex-shrink-0">{new Date(ev.created_at).toLocaleString('pt-BR')}</span>
                        <span className="font-medium">{ev.event_type}</span>
                        {ev.from_stage && ev.to_stage && <span className="text-gray-400">{ev.from_stage} → {ev.to_stage}</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Created */}
              <p className="text-xs text-gray-400">Criado em {new Date(card.created_at).toLocaleString('pt-BR')}</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
