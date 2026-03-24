// ═══════════════════════════════════════════════════════════════════════
// lib/pipeline/card-detail.ts — Card detail aggregation with enrichment
// ═══════════════════════════════════════════════════════════════════════

import * as db from './db'
import { logPipeline } from './observability'
import { enrichEntityData, type EnrichedEntityData } from './linking'
import type { CardDetail, PipelineCard, PipelineCardEvent, AdUsageFlag } from './contracts'

export type EnrichedCardDetail = CardDetail & {
  enriched: EnrichedEntityData
}

export async function getCardDetail(cardId: string, wsId: string): Promise<{
  detail: EnrichedCardDetail | null; error: string | null
}> {
  const { data: cardData, error: cErr } = await db.fetchCardById(cardId, wsId)
  if (cErr || !cardData) return { detail: null, error: cErr ? String(cErr) : 'not_found' }
  const card = cardData as PipelineCard

  const [eventsRes, adFlagsRes, enriched] = await Promise.all([
    db.fetchCardEvents(cardId),
    db.fetchAdFlagsForEntity(wsId, card.entity_type, card.entity_id),
    enrichEntityData(wsId, card.entity_type, card.entity_id),
  ])

  const events = (eventsRes.data ?? []) as PipelineCardEvent[]
  const adFlags = (adFlagsRes.data ?? []) as AdUsageFlag[]

  logPipeline('pipeline_card_detail_opened', {
    workspace_id: wsId,
    data: {
      card_id: cardId, entity_type: card.entity_type,
      events_count: events.length, ad_flags_count: adFlags.length,
      enriched_mentions: enriched.recent_mentions.length,
      enriched_health: enriched.health != null,
      enriched_related_cards: enriched.related_cards.length,
    },
  })

  return {
    detail: { card, events, ad_flags: adFlags, entity_data: card.metadata_json, enriched },
    error: null,
  }
}
