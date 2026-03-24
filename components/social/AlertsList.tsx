"use client"

type AlertItem = {
  id: string
  severity: string
  title: string
  body?: string
  status: string
  created_at: string
}

type Props = {
  alerts: AlertItem[]
  loading?: boolean
  onMarkRead?: (id: string) => void
  onDismiss?: (id: string) => void
}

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

export default function AlertsList({ alerts, loading, onMarkRead, onDismiss }: Props) {
  if (loading) return <p className="text-sm text-text-muted">Carregando alertas...</p>

  if (alerts.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-text-muted">Nenhum alerta.</p>
        <p className="text-xs text-text-muted mt-1">Configure regras de alerta para receber notificações automáticas.</p>
      </div>
    )
  }

  return (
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
              <p className="text-[10px] text-text-muted">{new Date(a.created_at).toLocaleString('pt-BR')}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {a.status === 'unread' && onMarkRead && (
                <button onClick={() => onMarkRead(a.id)} className="text-xs text-text-muted hover:text-text-primary">
                  Marcar lido
                </button>
              )}
              {onDismiss && a.status !== 'dismissed' && (
                <button onClick={() => onDismiss(a.id)} className="text-xs text-red-400 hover:underline">
                  Dispensar
                </button>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
