// ═══════════════════════════════════════════════════════════════════════
// lib/workspace-context.tsx
// React context for workspace_id. Populated server-side by layout,
// consumed client-side by hooks. Query string is fallback only.
// ═══════════════════════════════════════════════════════════════════════

"use client"

import { createContext, useContext, type ReactNode } from 'react'

type WorkspaceCtx = { workspaceId: string }

const Ctx = createContext<WorkspaceCtx>({ workspaceId: '' })

export function WorkspaceProvider({ workspaceId, children }: { workspaceId: string; children: ReactNode }) {
  return <Ctx.Provider value={{ workspaceId }}>{children}</Ctx.Provider>
}

export function useWorkspaceContext(): WorkspaceCtx {
  return useContext(Ctx)
}
