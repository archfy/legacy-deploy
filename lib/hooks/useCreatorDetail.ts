// ═══════════════════════════════════════════════════════════════════════
// lib/hooks/useCreatorDetail.ts
// Data hook for creator detail page.
// Encapsulates fetch lifecycle — component never calls setState in useEffect.
// ═══════════════════════════════════════════════════════════════════════

import { useState, useEffect, useRef, useCallback } from 'react'

type PlatformProfile = {
  id: string
  platform: string
  handle: string
  display_name: string | null
  followers_count: number
  engagement_rate: number
  avg_views: number
  avg_likes: number
  avg_comments: number
}

type Creator = {
  id: string
  canonical_name: string
  primary_platform: string
  primary_handle: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  country: string | null
  language: string | null
  is_active: boolean
  platform_profiles: PlatformProfile[]
}

type HealthScore = { score: number; tier: string; signals_json: Record<string, number>; computed_at: string }

type MediaKit = {
  headline: string | null
  short_bio: string | null
  categories: string[]
  audience_summary: string | null
  platform_summary_json: Array<{ platform: string; handle: string; followers: number; engagement_rate: number }>
  links_json: Array<{ label: string; url: string }>
}

type DetailState = {
  creator: Creator | null
  health: HealthScore | null
  mediaKit: MediaKit | null
  loading: boolean
}

export function useCreatorDetail(creatorId: string, workspaceId: string) {
  const [state, setState] = useState<DetailState>({
    creator: null, health: null, mediaKit: null, loading: true,
  })
  const [computing, setComputing] = useState(false)
  const [generating, setGenerating] = useState(false)

  const cancelRef = useRef(false)

  useEffect(() => {
    if (!workspaceId || !creatorId) return

    cancelRef.current = false
    // No synchronous setState — initial state handles loading: true.

    Promise.all([
      fetch(`/api/creators/${creatorId}?workspace_id=${workspaceId}`).then(r => r.json()),
      fetch(`/api/creators/${creatorId}/health?workspace_id=${workspaceId}`).then(r => r.json()),
      fetch(`/api/creators/${creatorId}/media-kit?workspace_id=${workspaceId}`).then(r => r.json()),
    ])
      .then(([cJson, hJson, mJson]) => {
        if (!cancelRef.current) {
          setState({
            creator: cJson.creator ?? null,
            health: hJson.health ?? null,
            mediaKit: mJson.media_kit ?? null,
            loading: false,
          })
        }
      })
      .catch(() => {
        if (!cancelRef.current) setState(prev => ({ ...prev, loading: false }))
      })

    return () => { cancelRef.current = true }
  }, [workspaceId, creatorId])

  const computeHealth = useCallback(() => {
    setComputing(true)
    fetch(`/api/creators/${creatorId}/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: workspaceId }),
    })
      .then(r => r.json())
      .then(json => {
        if (json.health) setState(prev => ({ ...prev, health: json.health }))
      })
      .catch(() => { /* ignore */ })
      .finally(() => { setComputing(false) })
  }, [creatorId, workspaceId])

  const generateKit = useCallback(() => {
    setGenerating(true)
    fetch(`/api/creators/${creatorId}/media-kit`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: workspaceId, auto_generate: true }),
    })
      .then(r => r.json())
      .then(json => {
        if (json.media_kit) setState(prev => ({ ...prev, mediaKit: json.media_kit }))
      })
      .catch(() => { /* ignore */ })
      .finally(() => { setGenerating(false) })
  }, [creatorId, workspaceId])

  return { ...state, computing, generating, computeHealth, generateKit }
}
