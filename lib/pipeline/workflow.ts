// ═══════════════════════════════════════════════════════════════════════
// lib/pipeline/workflow.ts — Stage transitions
// ═══════════════════════════════════════════════════════════════════════

import * as db from './db'
import { logPipeline } from './observability'
import { isValidTransition, type Stage, type PipelineCard } from './contracts'

export async function moveCard(cardId: string, wsId: string, toStage: Stage, actorId?: string): Promise<{
  card: PipelineCard | null; error: string | null
}> {
  const { data: existing, error: fErr } = await db.fetchCardById(cardId, wsId)
  if (fErr || !existing) return { card: null, error: fErr ? String(fErr) : 'card_not_found' }

  const card = existing as PipelineCard
  const fromStage = card.stage as Stage

  if (fromStage === toStage) return { card, error: null }
  if (!isValidTransition(fromStage, toStage)) return { card: null, error: 'invalid_transition' }

  const { data: updated, error: uErr } = await db.updateCard(cardId, wsId, { stage: toStage })
  if (uErr) return { card: null, error: String(uErr) }

  await db.insertCardEvent({
    workspace_id: wsId, card_id: cardId, event_type: 'moved',
    from_stage: fromStage, to_stage: toStage, actor_id: actorId ?? null,
  })

  logPipeline('pipeline_card_moved', {
    workspace_id: wsId,
    data: { card_id: cardId, from: fromStage, to: toStage },
  })

  return { card: updated as PipelineCard, error: null }
}
