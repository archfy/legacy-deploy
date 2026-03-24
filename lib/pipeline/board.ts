// ═══════════════════════════════════════════════════════════════════════
// lib/pipeline/board.ts — Board domain logic
// ═══════════════════════════════════════════════════════════════════════

import * as db from './db'
import { logPipeline } from './observability'
import type { PipelineBoard, BoardScope } from './contracts'

export async function getOrCreateBoard(wsId: string, scope: BoardScope, name?: string): Promise<{
  board: PipelineBoard | null; error: string | null
}> {
  const boardName = name ?? `${scope.charAt(0).toUpperCase()}${scope.slice(1)} Pipeline`
  const { data, error } = await db.upsertBoard(wsId, boardName, scope)
  if (error) return { board: null, error: String(error) }
  logPipeline('pipeline_board_loaded', { workspace_id: wsId, data: { scope } })
  return { board: data as PipelineBoard, error: null }
}

export async function listBoards(wsId: string): Promise<{ boards: PipelineBoard[]; error: string | null }> {
  const { data, error } = await db.fetchBoards(wsId)
  if (error) return { boards: [], error: String(error) }
  return { boards: (data ?? []) as PipelineBoard[], error: null }
}
