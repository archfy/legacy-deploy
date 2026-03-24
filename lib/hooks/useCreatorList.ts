// ═══════════════════════════════════════════════════════════════════════
// lib/hooks/useCreatorList.ts
// Data hook for creator listing page.
// Encapsulates fetch lifecycle — component never calls setState in useEffect.
// ═══════════════════════════════════════════════════════════════════════

import { useState, useEffect, useRef } from 'react'

type Creator = {
  id: string
  canonical_name: string
  primary_platform: string
  primary_handle: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  is_active: boolean
}

type HealthMap = Record<string, { score: number; tier: string }>

type CreatorListState = {
  creators: Creator[]
  healthMap: HealthMap
  loading: boolean
}

export function useCreatorList(workspaceId: string, platform?: string): CreatorListState {
  const [state, setState] = useState<CreatorListState>({
    creators: [],
    healthMap: {},
    loading: true,
  })

  const cancelRef = useRef(false)

  useEffect(() => {
    if (!workspaceId) return

    cancelRef.current = false
    // No synchronous setState here — initial state handles loading: true.
    // On dep change, stale data shows briefly until fetch resolves.

    const params = new URLSearchParams({ workspace_id: workspaceId })
    if (platform) params.set('platform', platform)

    fetch(`/api/creators?${params}`)
      .then(r => r.json())
      .then(json => {
        if (cancelRef.current) return
        const list: Creator[] = json.creators ?? []
        const hMap: HealthMap = {}

        // Fetch health scores in parallel
        return Promise.all(
          list.map(c =>
            fetch(`/api/creators/${c.id}/health?workspace_id=${workspaceId}`)
              .then(r => r.json())
              .then(hJson => {
                if (hJson.health) hMap[c.id] = { score: hJson.health.score, tier: hJson.health.tier }
              })
              .catch(() => { /* ignore */ }),
          ),
        ).then(() => {
          if (!cancelRef.current) {
            setState({ creators: list, healthMap: hMap, loading: false })
          }
        })
      })
      .catch(() => {
        if (!cancelRef.current) setState(prev => ({ ...prev, loading: false }))
      })

    return () => { cancelRef.current = true }
  }, [workspaceId, platform])

  return state
}
