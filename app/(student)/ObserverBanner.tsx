/* ═══ MÓDULO: ObserverUI — Observer Banner ═══
   ID: M09 (partial)
   ORIGEM: "banner read-only na área observada, botão de saída"
   DEPENDE DE: M03 (ObserverContext)
   RECEBE: observer context info
   EXPÕE: ObserverBanner (React component)
   ESTADO: display state from observer context
   BINDINGS CONTRATUAIS: read_only, identidade_soberana
═══ */

'use client'
/* eslint-disable @typescript-eslint/no-unused-vars */

import { useState } from 'react'

export function ObserverBanner({
  workspaceName,
  viewProfile,
  sessionId,
  targetWorkspaceId,
}: {
  workspaceName: string
  viewProfile: string
  sessionId: string
  targetWorkspaceId: string
}) {
  const [exiting, setExiting] = useState(false)

  const handleExit = async () => {
    setExiting(true)
    try {
      await fetch('/api/admin/observer/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target_workspace_id: targetWorkspaceId }),
      })
      window.location.href = '/admin'
    } catch {
      setExiting(false)
    }
  }

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] bg-amber-600 text-black px-4 py-2 flex items-center justify-between text-sm font-medium shadow-lg">
      <div className="flex items-center gap-2">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
        </svg>
        <span>MODO OBSERVADOR</span>
        <span className="opacity-75">·</span>
        <span className="opacity-75">{workspaceName}</span>
        <span className="opacity-75">·</span>
        <span className="opacity-75">como {viewProfile}</span>
        <span className="opacity-75">·</span>
        <span className="font-bold">READ-ONLY</span>
      </div>
      <button
        onClick={handleExit}
        disabled={exiting}
        className="px-3 py-1 bg-black/20 hover:bg-black/30 rounded text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50"
      >
        {exiting ? 'Saindo...' : 'Sair do Observer Mode'}
      </button>
    </div>
  )
}
