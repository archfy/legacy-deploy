/* ═══ MÓDULO: ObserverUI — Admin Entrypoint ═══
   ID: M09
   ORIGEM: "botão 'Abrir em modo observador' no workspace detail"
   DEPENDE DE: M02 (ObserverSession), R01 (start route), R02 (stop route)
   RECEBE: workspaceId, workspaceName
   EXPÕE: ObserverButton (React component)
   ESTADO: observer session active/inactive
   BINDINGS CONTRATUAIS: identidade_soberana, observer_session
═══ */

'use client'

import { useState, useEffect, useCallback } from 'react'

type ViewProfile = 'owner' | 'manager' | 'collaborator' | 'mentee'

export function ObserverButton({
  workspaceId,
  workspaceName,
}: {
  workspaceId: string
  workspaceName: string
}) {
  const [active, setActive] = useState(false)
  const [loading, setLoading] = useState(false)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [viewProfile, setViewProfile] = useState<ViewProfile>('owner')
  const [error, setError] = useState<string | null>(null)

  // Check for active observer session on mount
  useEffect(() => {
    fetch(`/api/admin/observer/context?target_workspace_id=${workspaceId}`)
      .then(r => r.json())
      .then(data => {
        if (data.active) {
          setActive(true)
          setSessionId(data.session?.id ?? null)
          setViewProfile(data.view_profile ?? 'owner')
        }
      })
      .catch(() => {})
  }, [workspaceId])

  const startObserver = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/observer/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_workspace_id: workspaceId,
          view_profile: viewProfile,
          reason: `Observing workspace "${workspaceName}"`,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Failed to start observer')
        return
      }
      setActive(true)
      setSessionId(data.session?.id ?? null)
    } catch {
      setError('Network error')
    } finally {
      setLoading(false)
    }
  }, [workspaceId, workspaceName, viewProfile])

  const stopObserver = useCallback(async () => {
    setLoading(true)
    try {
      await fetch('/api/admin/observer/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target_workspace_id: workspaceId }),
      })
      setActive(false)
      setSessionId(null)
    } catch {
      setError('Failed to stop observer')
    } finally {
      setLoading(false)
    }
  }, [workspaceId])

  if (active) {
    return (
      <div className="flex items-center gap-3 p-3 bg-amber-900/20 border border-amber-700/30 rounded-lg">
        <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
        <div className="flex-1">
          <p className="text-sm font-medium text-amber-300">Modo Observador Ativo</p>
          <p className="text-xs text-amber-400/70">
            Visualizando como {viewProfile} · Read-only · {sessionId?.slice(0, 8)}...
          </p>
        </div>
        <button
          onClick={stopObserver}
          disabled={loading}
          className="px-3 py-1.5 text-xs font-medium bg-amber-600/20 hover:bg-amber-600/40 text-amber-300 border border-amber-600/30 rounded-md transition-colors disabled:opacity-50"
        >
          {loading ? 'Saindo...' : 'Encerrar Observação'}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <select
          value={viewProfile}
          onChange={e => setViewProfile(e.target.value as ViewProfile)}
          className="text-xs bg-bg-card border border-border rounded px-2 py-1.5 text-text-primary"
        >
          <option value="owner">Visualizar como Owner</option>
          <option value="manager">Visualizar como Manager</option>
          <option value="collaborator">Visualizar como Colaborador</option>
          <option value="mentee">Visualizar como Mentorado</option>
        </select>
        <button
          onClick={startObserver}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600/20 hover:bg-blue-600/40 text-blue-300 border border-blue-600/30 rounded-md transition-colors disabled:opacity-50"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
          {loading ? 'Abrindo...' : 'Modo Observador'}
        </button>
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  )
}
