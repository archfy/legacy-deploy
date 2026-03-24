// ═══════════════════════════════════════════════════════════════════════
// lib/hooks/useAdMonitor.ts — Data hook for Ads Monitorados page
// Encapsulates fetch + filter + optimistic unlink.
// ═══════════════════════════════════════════════════════════════════════

import { useState, useEffect, useRef, useCallback } from 'react'

type AdFlag = {
  id: string; entity_type: string; entity_id: string; ad_platform: string
  external_ad_id: string | null; campaign_name: string | null; adset_name: string | null
  ad_name: string | null; status: string; observed_at: string; metadata_json: Record<string, unknown>
}

type AdMonitorState = {
  flags: AdFlag[]
  loading: boolean
}

export function useAdMonitor(workspaceId: string, entityType: string) {
  const [state, setState] = useState<AdMonitorState>({ flags: [], loading: true })
  const cancelRef = useRef(false)

  useEffect(() => {
    if (!workspaceId) return
    cancelRef.current = false

    const params = new URLSearchParams({ workspace_id: workspaceId })
    if (entityType) params.set('entity_type', entityType)

    fetch(`/api/ads-monitorados?${params}`)
      .then(r => r.json())
      .then(json => {
        if (!cancelRef.current) setState({ flags: json.flags ?? [], loading: false })
      })
      .catch(() => {
        if (!cancelRef.current) setState(prev => ({ ...prev, loading: false }))
      })

    return () => { cancelRef.current = true }
  }, [workspaceId, entityType])

  const unlinkFlag = useCallback((id: string) => {
    // Optimistic removal
    setState(prev => ({ ...prev, flags: prev.flags.filter(f => f.id !== id) }))

    fetch('/api/ads-monitorados/link', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: workspaceId, id }),
    }).catch(() => {
      // On failure: refetch
      fetch(`/api/ads-monitorados?workspace_id=${workspaceId}`)
        .then(r => r.json())
        .then(json => { setState({ flags: json.flags ?? [], loading: false }) })
        .catch(() => {})
    })
  }, [workspaceId])

  return { ...state, unlinkFlag }
}
