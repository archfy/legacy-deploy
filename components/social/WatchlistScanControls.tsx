"use client"

import { useState, useEffect, useCallback } from 'react'
import ScanStatusBanner from './ScanStatusBanner'

type ReadinessInfo = {
  can_fetch_posts?: boolean
  can_fetch_comments?: boolean
  can_incremental_sync?: boolean
  requires_reconnect?: boolean
  reason_human?: string | null
}

type Props = {
  watchlistId: string
  workspaceId: string
  lastScanAt: string | null
  lastScanStatus: string | null
  lastScanError: string | null
  mentionsCount: number
}

export default function WatchlistScanControls({ watchlistId, workspaceId, lastScanAt, lastScanStatus, lastScanError, mentionsCount }: Props) {
  const [scanning, setScanning] = useState(false)
  const [result, setResult] = useState<Record<string, unknown> | null>(null)
  const [readiness, setReadiness] = useState<ReadinessInfo | null>(null)

  // Check readiness on mount (lightweight: just validates connector, no scan)
  const checkReadiness = useCallback(async () => {
    try {
      // Use scan route with empty posts to trigger connector validation only
      const res = await fetch('/api/social/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, watchlist_id: watchlistId, posts: [], dry_run: true }),
      })
      const json = await res.json()
      if (json.connector_status) {
        setReadiness(json.connector_status)
      } else if (json.success !== undefined) {
        // Scan succeeded → connector is ready
        setReadiness({ can_fetch_posts: true, can_fetch_comments: true, can_incremental_sync: true })
      }
    } catch { /* ignore */ }
  }, [workspaceId, watchlistId])

  useEffect(() => { void checkReadiness() }, [checkReadiness]) // eslint-disable-line react-hooks/set-state-in-effect

  const handleScan = async () => {
    setScanning(true)
    setResult(null)
    try {
      const res = await fetch('/api/social/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, watchlist_id: watchlistId }),
      })
      const json = await res.json()
      setResult(json)
      if (json.connector_status) setReadiness(json.connector_status)
    } catch { /* ignore */ }
    setScanning(false)
  }

  return (
    <div className="space-y-2">
      <ScanStatusBanner
        lastScanAt={lastScanAt}
        lastScanStatus={lastScanStatus}
        lastScanError={lastScanError}
        mentionsCount={mentionsCount}
        readiness={readiness}
        onScanNow={handleScan}
        scanning={scanning}
      />
      {result && !result.connector_status && (
        <div className="text-[10px] text-text-muted bg-bg-surface border border-border rounded-lg p-2">
          Resultado: {String(result.mentions_created ?? 0)} criadas, {String(result.mentions_skipped ?? 0)} ignoradas
          {Array.isArray(result.errors) && result.errors.length > 0 ? ` — ${result.errors.length} erro(s)` : ''}
        </div>
      )}
    </div>
  )
}
