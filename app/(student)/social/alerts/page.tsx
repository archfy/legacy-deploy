"use client"

import { useState, useEffect, useCallback, Suspense } from 'react'
import { useWorkspaceContext } from '@/lib/workspace-context'
import type { SocialAlert } from '@/lib/social-listening/types'

const SEVERITY_STYLES: Record<string, string> = {
  critical: 'border-red-500/30 bg-red-500/5',
  warning: 'border-yellow-500/25 bg-yellow-500/5',
  info: 'border-border bg-bg-surface',
}

const SEVERITY_BADGE: Record<string, string> = {
  critical: 'bg-red-500/20 text-red-400',
  warning: 'bg-yellow-500/20 text-yellow-400',
  info: 'bg-zinc-500/20 text-zinc-400',
}

function AlertsContent() {
  const [alerts, setAlerts] = useState<SocialAlert[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)

  const { workspaceId } = useWorkspaceContext()

  const load = useCallback(async () => {
    if (!workspaceId) return
    setLoading(true)
    try {
      const res = await fetch(`/api/social/alerts?workspace_id=${workspaceId}`)
      const json = await res.json()
      setAlerts(json.alerts ?? [])
      setUnread(json.unread_count ?? 0)
    } catch { /* ignore */ }
    setLoading(false)
  }, [workspaceId])

  useEffect(() => { void load() }, [load]) // eslint-disable-line react-hooks/set-state-in-effect

  const markRead = async (id: string) => {
    await fetch('/api/social/alerts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: workspaceId, action: 'mark_read', alert_id: id }),
    })
    await load()
  }

  const markAllRead = async () => {
    await fetch('/api/social/alerts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: workspaceId, action: 'mark_all_read' }),
    })
    await load()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-text-primary">Alertas</h1>
          {unread > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs bg-red-500/20 text-red-400 font-medium">
              {unread} não lido{unread > 1 ? 's' : ''}
            </span>
          )}
        </div>
        {unread > 0 && (
          <button onClick={markAllRead} className="text-xs text-indigo-400 hover:underline">
            Marcar todos como lidos
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-text-muted">Carregando...</p>
      ) : alerts.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-text-muted">Nenhum alerta.</p>
          <p className="text-xs text-text-muted mt-1">Configure regras de alerta para receber notificações automáticas.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((a) => (
            <div
              key={a.id}
              className={`rounded-xl border p-4 ${SEVERITY_STYLES[a.severity] ?? SEVERITY_STYLES.info} ${a.status === 'unread' ? 'ring-1 ring-indigo-500/20' : 'opacity-80'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${SEVERITY_BADGE[a.severity] ?? SEVERITY_BADGE.info}`}>
                      {a.severity}
                    </span>
                    <h3 className="text-sm font-medium text-text-primary">{a.title}</h3>
                  </div>
                  {a.body && <p className="text-xs text-text-secondary">{a.body}</p>}
                  <p className="text-[10px] text-text-muted">
                    {new Date(a.created_at).toLocaleString('pt-BR')}
                  </p>
                </div>
                {a.status === 'unread' && (
                  <button
                    onClick={() => markRead(a.id)}
                    className="text-xs text-text-muted hover:text-text-primary shrink-0"
                  >
                    Marcar lido
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function AlertsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-text-muted py-4">Carregando alertas...</p>}>
      <AlertsContent />
    </Suspense>
  )
}
