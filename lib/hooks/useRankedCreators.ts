// ═══════════════════════════════════════════════════════════════════════
// lib/hooks/useRankedCreators.ts
// Data hook for super-creators ranking page.
// Encapsulates fetch lifecycle — component never calls setState in useEffect.
// ═══════════════════════════════════════════════════════════════════════

import { useState, useEffect, useRef } from 'react'

type RankedCreator = {
  id: string
  creator_id: string
  score: number
  tier: string
  signals_json: Record<string, number>
  computed_at: string
  creator_profiles: {
    id: string
    canonical_name: string
    primary_platform: string
    primary_handle: string
    display_name: string | null
    avatar_url: string | null
  }
}

type RankedState = {
  ranked: RankedCreator[]
  loading: boolean
}

export function useRankedCreators(workspaceId: string): RankedState {
  const [state, setState] = useState<RankedState>({ ranked: [], loading: true })
  const cancelRef = useRef(false)

  useEffect(() => {
    if (!workspaceId) return

    cancelRef.current = false

    fetch(`/api/creators?workspace_id=${workspaceId}&limit=200`)
      .then(r => r.json())
      .then(json => {
        if (cancelRef.current) return
        const creators = (json.creators ?? []) as RankedCreator['creator_profiles'][]
        const items: RankedCreator[] = []

        return Promise.all(
          creators.map(c =>
            fetch(`/api/creators/${c.id}/health?workspace_id=${workspaceId}`)
              .then(r => r.json())
              .then(hJson => {
                if (hJson.health) items.push({ ...hJson.health, creator_profiles: c })
              })
              .catch(() => { /* ignore */ }),
          ),
        ).then(() => {
          if (!cancelRef.current) {
            items.sort((a, b) => b.score - a.score)
            setState({ ranked: items, loading: false })
          }
        })
      })
      .catch(() => {
        if (!cancelRef.current) setState(prev => ({ ...prev, loading: false }))
      })

    return () => { cancelRef.current = true }
  }, [workspaceId])

  return state
}
