"use client"

type ReadinessInfo = {
  can_fetch_posts?: boolean
  can_fetch_comments?: boolean
  can_incremental_sync?: boolean
  requires_reconnect?: boolean
  reason_human?: string | null
}

type Props = {
  lastScanAt: string | null
  lastScanStatus: string | null
  lastScanError: string | null
  mentionsCount: number
  readiness?: ReadinessInfo | null
  onScanNow?: () => void
  scanning?: boolean
}

function ReadinessBadges({ readiness }: { readiness: ReadinessInfo }) {
  return (
    <div className="flex items-center gap-2 flex-wrap mt-1">
      <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${readiness.can_fetch_posts ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
        {readiness.can_fetch_posts ? '✓' : '✗'} Posts
      </span>
      <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${readiness.can_fetch_comments ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-500/20 text-zinc-400'}`}>
        {readiness.can_fetch_comments ? '✓' : '—'} Comments
      </span>
      <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${readiness.can_incremental_sync ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-500/20 text-zinc-400'}`}>
        {readiness.can_incremental_sync ? '✓' : '—'} Delta Sync
      </span>
    </div>
  )
}

export default function ScanStatusBanner({ lastScanAt, lastScanStatus, lastScanError, mentionsCount, readiness, onScanNow, scanning }: Props) {
  // Not ready state
  if (readiness && !readiness.can_fetch_posts) {
    return (
      <div className="bg-red-500/5 border border-red-500/20 rounded-lg px-4 py-2.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-red-400 font-medium">Conector não está pronto</p>
            {readiness.reason_human && <p className="text-[10px] text-text-muted mt-0.5">{readiness.reason_human}</p>}
            <ReadinessBadges readiness={readiness} />
          </div>
          {readiness.requires_reconnect && (
            <a href="/integrations" className="px-3 py-1 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-500 shrink-0">
              Reconectar
            </a>
          )}
        </div>
      </div>
    )
  }

  // Never scanned
  if (!lastScanAt && !lastScanError) {
    return (
      <div className="bg-bg-surface border border-border rounded-lg px-4 py-2.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-text-muted">Nenhum scan realizado ainda.</p>
            <p className="text-[10px] text-text-muted">Configure keywords e creators, depois execute o scan.</p>
            {readiness && <ReadinessBadges readiness={readiness} />}
          </div>
          {onScanNow && (
            <button onClick={onScanNow} disabled={scanning} className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-500 disabled:opacity-50 shrink-0">
              {scanning ? 'Escaneando...' : 'Escanear agora'}
            </button>
          )}
        </div>
      </div>
    )
  }

  // Success / partial
  if (lastScanStatus === 'success' || lastScanStatus === 'partial') {
    return (
      <div className={`rounded-lg px-4 py-2.5 ${lastScanStatus === 'success' ? 'bg-emerald-500/5 border border-emerald-500/20' : 'bg-yellow-500/5 border border-yellow-500/20'}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-text-primary">
              Último scan: {lastScanAt ? new Date(lastScanAt).toLocaleString('pt-BR') : '—'}
            </p>
            <p className="text-[10px] text-text-muted">{mentionsCount} menções{lastScanStatus === 'partial' ? ' (parcial)' : ''}</p>
            {readiness && <ReadinessBadges readiness={readiness} />}
          </div>
          {onScanNow && (
            <button onClick={onScanNow} disabled={scanning} className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-500 disabled:opacity-50 shrink-0">
              {scanning ? 'Escaneando...' : 'Escanear novamente'}
            </button>
          )}
        </div>
      </div>
    )
  }

  // Error state
  return (
    <div className="bg-red-500/5 border border-red-500/20 rounded-lg px-4 py-2.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-red-400">Erro no último scan</p>
          <p className="text-[10px] text-text-muted">{lastScanError ?? 'Erro desconhecido'}</p>
          {readiness && <ReadinessBadges readiness={readiness} />}
        </div>
        {onScanNow && (
          <button onClick={onScanNow} disabled={scanning} className="px-3 py-1 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-500 disabled:opacity-50 shrink-0">
            {scanning ? 'Tentando...' : 'Tentar novamente'}
          </button>
        )}
      </div>
    </div>
  )
}
