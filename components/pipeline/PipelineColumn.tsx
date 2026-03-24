"use client"

import PipelineCard from './PipelineCard'

type Card = { id: string; title: string; subtitle: string | null; entity_type: string; priority: string; score: number }

type Props = {
  stageKey: string; label: string; color: string; cards: Card[]
  onCardClick?: (id: string) => void
}

const COLOR_MAP: Record<string, string> = {
  gray: 'bg-gray-100', blue: 'bg-blue-100', indigo: 'bg-indigo-100', violet: 'bg-violet-100',
  amber: 'bg-amber-100', emerald: 'bg-emerald-100', green: 'bg-green-100', slate: 'bg-slate-100',
}

export default function PipelineColumn({ stageKey, label, color, cards, onCardClick }: Props) {
  return (
    <div className="flex-shrink-0 w-72">
      <div className={`rounded-t-lg px-3 py-2 ${COLOR_MAP[color] ?? 'bg-gray-100'}`}>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-800">{label}</h3>
          <span className="text-xs text-gray-500 tabular-nums">{cards.length}</span>
        </div>
      </div>
      <div className="space-y-2 p-2 bg-gray-50 rounded-b-lg min-h-[200px]" data-stage={stageKey}>
        {cards.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-4">Vazio</p>
        ) : (
          cards.map(c => (
            <PipelineCard key={c.id} id={c.id} title={c.title} subtitle={c.subtitle}
              entityType={c.entity_type} priority={c.priority} score={c.score}
              onClick={onCardClick} />
          ))
        )}
      </div>
    </div>
  )
}
