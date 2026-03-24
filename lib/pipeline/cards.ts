// ═══════════════════════════════════════════════════════════════════════
// lib/pipeline/cards.ts — Card CRUD
// ═══════════════════════════════════════════════════════════════════════

import * as db from './db'
import { logPipeline } from './observability'
import type { PipelineCard } from './contracts'

export async function listCards(boardId: string, stage?: string): Promise<{
  cards: PipelineCard[]; error: string | null
}> {
  const { data, error } = await db.fetchCards(boardId, stage)
  if (error) return { cards: [], error: String(error) }
  return { cards: (data ?? []) as PipelineCard[], error: null }
}

export async function getCard(id: string, wsId: string): Promise<{
  card: PipelineCard | null; error: string | null
}> {
  const { data, error } = await db.fetchCardById(id, wsId)
  if (error) return { card: null, error: String(error) }
  return { card: data as PipelineCard, error: null }
}

export async function createPipelineCard(input: {
  workspace_id: string; board_id: string; entity_type: string; entity_id: string
  title: string; subtitle?: string; priority?: string; stage?: string
  score?: number; metadata_json?: Record<string, unknown>
}): Promise<{ card: PipelineCard | null; error: string | null }> {
  const { data, error } = await db.createCard(input)
  if (error) return { card: null, error: String(error) }
  const card = data as PipelineCard

  await db.insertCardEvent({
    workspace_id: input.workspace_id, card_id: card.id,
    event_type: 'created', to_stage: card.stage,
    payload_json: { title: card.title, entity_type: card.entity_type },
  })

  logPipeline('pipeline_card_created', {
    workspace_id: input.workspace_id,
    data: { card_id: card.id, entity_type: card.entity_type, stage: card.stage },
  })

  return { card, error: null }
}
