// ═══════════════════════════════════════════════════════════════════════
// lib/pipeline/db.ts — Supabase helpers for Pipeline + Ads Usage
// ═══════════════════════════════════════════════════════════════════════

import { getAdmin } from './admin'

function db() { return getAdmin() }

// ── Boards ───────────────────────────────────────────────────────────

export async function fetchBoards(wsId: string) {
  return db().from('pipeline_boards').select('*').eq('workspace_id', wsId).order('created_at', { ascending: false })
}

export async function fetchBoardByScope(wsId: string, scope: string) {
  return db().from('pipeline_boards').select('*').eq('workspace_id', wsId).eq('scope', scope).single()
}

export async function upsertBoard(wsId: string, name: string, scope: string) {
  return db().from('pipeline_boards')
    .upsert({ workspace_id: wsId, name, scope, updated_at: new Date().toISOString() }, { onConflict: 'workspace_id,scope' })
    .select().single()
}

// ── Cards ────────────────────────────────────────────────────────────

export async function fetchCards(boardId: string, stage?: string) {
  let q = db().from('pipeline_cards').select('*').eq('board_id', boardId).order('score', { ascending: false })
  if (stage) q = q.eq('stage', stage)
  return q
}

export async function fetchCardById(id: string, wsId: string) {
  return db().from('pipeline_cards').select('*').eq('id', id).eq('workspace_id', wsId).single()
}

export async function createCard(data: Record<string, unknown>) {
  return db().from('pipeline_cards').insert(data).select().single()
}

export async function updateCard(id: string, wsId: string, data: Record<string, unknown>) {
  return db().from('pipeline_cards').update({ ...data, updated_at: new Date().toISOString() }).eq('id', id).eq('workspace_id', wsId).select().single()
}

// ── Card Events ──────────────────────────────────────────────────────

export async function insertCardEvent(data: Record<string, unknown>) {
  return db().from('pipeline_card_events').insert(data).select().single()
}

export async function fetchCardEvents(cardId: string) {
  return db().from('pipeline_card_events').select('*').eq('card_id', cardId).order('created_at', { ascending: false })
}

// ── Ad Usage Flags ───────────────────────────────────────────────────

export async function fetchAdFlags(wsId: string, entityType?: string, entityId?: string) {
  let q = db().from('ad_usage_flags').select('*').eq('workspace_id', wsId).order('created_at', { ascending: false })
  if (entityType) q = q.eq('entity_type', entityType)
  if (entityId) q = q.eq('entity_id', entityId)
  return q
}

export async function fetchAdFlagById(id: string, wsId: string) {
  return db().from('ad_usage_flags').select('*').eq('id', id).eq('workspace_id', wsId).single()
}

export async function insertAdFlag(data: Record<string, unknown>) {
  return db().from('ad_usage_flags').insert(data).select().single()
}

export async function deleteAdFlag(id: string, wsId: string) {
  return db().from('ad_usage_flags').delete().eq('id', id).eq('workspace_id', wsId)
}

// ── Cross-domain lookups ─────────────────────────────────────────────

export async function fetchAdFlagsForEntity(wsId: string, entityType: string, entityId: string) {
  return db().from('ad_usage_flags').select('*').eq('workspace_id', wsId).eq('entity_type', entityType).eq('entity_id', entityId)
}

export async function fetchCardsByEntity(wsId: string, entityType: string, entityId: string) {
  return db().from('pipeline_cards').select('*').eq('workspace_id', wsId).eq('entity_type', entityType).eq('entity_id', entityId)
}
