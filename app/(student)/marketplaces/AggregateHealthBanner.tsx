'use client'

type HealthEntry = {
  status: 'fresh' | 'stale' | 'empty' | 'error'
  severity: 'ok' | 'warn' | 'critical'
}

type Props = {
  health: HealthEntry[]
}

export default function AggregateHealthBanner({ health }: Props) {
  if (!health || health.length === 0) return null

  const criticalCount = health.filter(h => h.severity === 'critical').length
  const errorCount = health.filter(h => h.status === 'error').length
  const staleCount = health.filter(h => h.status === 'stale').length
  const emptyCount = health.filter(h => h.status === 'empty').length

  if (criticalCount > 0) return (
    <div className="bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-2.5 flex items-center gap-2">
      <span className="text-red-400 text-sm font-bold">!</span>
      <p className="text-red-400 text-xs font-medium">
        {criticalCount} marketplace(s) em estado crítico — dados muito antigos ou erro persistente. Ação imediata necessária.
      </p>
    </div>
  )

  if (errorCount > 0) return (
    <div className="bg-red-500/8 border border-red-500/25 rounded-lg px-4 py-2.5 flex items-center gap-2">
      <span className="text-red-400 text-sm">✕</span>
      <p className="text-red-400 text-xs">
        {errorCount} marketplace(s) com erro de sincronização. Verifique as integrações.
      </p>
    </div>
  )

  if (staleCount > 0) return (
    <div className="bg-yellow-500/8 border border-yellow-500/25 rounded-lg px-4 py-2.5 flex items-center gap-2">
      <span className="text-yellow-400 text-sm">⚠</span>
      <p className="text-yellow-400 text-xs">
        {staleCount} marketplace(s) com dados desatualizados. Os totais podem não refletir a realidade atual.
      </p>
    </div>
  )

  if (emptyCount > 0 && emptyCount < health.length) return (
    <div className="bg-bg-surface border border-border rounded-lg px-4 py-2.5 flex items-center gap-2">
      <span className="text-text-muted text-sm">○</span>
      <p className="text-text-muted text-xs">
        {emptyCount} marketplace(s) sem dados. Lance dados manuais para incluir no consolidado.
      </p>
    </div>
  )

  return null
}
