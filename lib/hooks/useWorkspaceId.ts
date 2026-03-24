// ═══════════════════════════════════════════════════════════════════════
// lib/hooks/useWorkspaceId.ts
// Resolves workspace_id from:
//   1. WorkspaceContext (server-populated via layout) — PRIMARY
//   2. URL searchParams — FALLBACK (debug/observer mode)
// ═══════════════════════════════════════════════════════════════════════

import { useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { useWorkspaceContext } from '@/lib/workspace-context'

export function useWorkspaceId(): string {
  const { workspaceId: fromContext } = useWorkspaceContext()
  const searchParams = useSearchParams()
  const fromUrl = useMemo(() => searchParams?.get('workspace_id') ?? '', [searchParams])

  // Context is primary; URL is fallback for debug/observer/direct links
  return fromContext || fromUrl
}
