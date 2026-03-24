// ═══════════════════════════════════════════════════════════════════════
// lib/hooks/usePipelineBoard.ts
// Encapsulates board fetch + optimistic card move.
// ═══════════════════════════════════════════════════════════════════════

import { useState, useEffect, useRef, useCallback } from 'react'

type Card = {
  id: string; title: string; subtitle: string | null; entity_type: string
  priority: string; score: number; stage: string; status: string
}

type BoardState = { boardId: string | null; cards: Card[]; loading: boolean; moving: string | null }

export function usePipelineBoard(workspaceId: string, scope: string) {
  const [state, setState] = useState<BoardState>({ boardId: null, cards: [], loading: true, moving: null })
  const cancelRef = useRef(false)

  // ── Initial load ───────────────────────────────────────────────────

  useEffect(() => {
    if (!workspaceId) return
    cancelRef.current = false

    fetch(`/api/pipeline`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: workspaceId, name: `${scope} Pipeline`, scope }),
    })
      .then(r => r.json())
      .then(json => {
        if (cancelRef.current) return
        const boardId = json.board?.id
        if (!boardId) { setState(prev => ({ ...prev, loading: false })); return }

        return fetch(`/api/pipeline/cards?workspace_id=${workspaceId}&board_id=${boardId}`)
          .then(r => r.json())
          .then(cJson => {
            if (!cancelRef.current) setState({ boardId, cards: cJson.cards ?? [], loading: false, moving: null })
          })
      })
      .catch(() => { if (!cancelRef.current) setState(prev => ({ ...prev, loading: false })) })

    return () => { cancelRef.current = true }
  }, [workspaceId, scope])

  // ── Optimistic move ────────────────────────────────────────────────

  const moveCard = useCallback((cardId: string, toStage: string) => {
    // Optimistic: update local state immediately
    setState(prev => ({
      ...prev,
      moving: cardId,
      cards: prev.cards.map(c => c.id === cardId ? { ...c, stage: toStage } : c),
    }))

    fetch(`/api/pipeline/cards/${cardId}/move`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: workspaceId, to_stage: toStage }),
    })
      .then(r => {
        if (!r.ok) {
          // Revert on failure — refetch
          return fetch(`/api/pipeline/cards?workspace_id=${workspaceId}&board_id=${state.boardId}`)
            .then(r2 => r2.json())
            .then(json => { setState(prev => ({ ...prev, cards: json.cards ?? prev.cards, moving: null })) })
        }
        setState(prev => ({ ...prev, moving: null }))
      })
      .catch(() => { setState(prev => ({ ...prev, moving: null })) })
  }, [workspaceId, state.boardId])

  return { ...state, moveCard }
}
