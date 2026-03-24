"use client"

import PipelineColumn from './PipelineColumn'
import { STAGE_DEFS } from '@/lib/pipeline/stages'

type Card = { id: string; title: string; subtitle: string | null; entity_type: string; priority: string; score: number; stage: string }

type Props = { cards: Card[]; onCardClick?: (id: string) => void }

export default function PipelineBoard({ cards, onCardClick }: Props) {
  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {STAGE_DEFS.map(stage => (
        <PipelineColumn
          key={stage.key}
          stageKey={stage.key}
          label={stage.label}
          color={stage.color}
          cards={cards.filter(c => c.stage === stage.key)}
          onCardClick={onCardClick}
        />
      ))}
    </div>
  )
}
