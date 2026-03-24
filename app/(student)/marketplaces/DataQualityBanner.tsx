'use client'

import type { DataHealth } from '@/lib/marketplaces/types'

type Props = {
  health: DataHealth | null | undefined
  subdomain: string // 'vendas' | 'estoque' | 'geral'
  onSync?: () => void
  syncing?: boolean
}

const CONFIG: Record<DataHealth, { bg: string; border: string; text: string; icon: string; message: (sub: string) => string; action?: string }> = {
  fresh: { bg: 'bg-emerald-500/5', border: 'border-emerald-500/20', text: 'text-emerald-400', icon: '✓', message: () => '', action: undefined },
  stale: {
    bg: 'bg-yellow-500/8', border: 'border-yellow-500/25', text: 'text-yellow-400', icon: '⚠',
    message: (sub) => `Os dados de ${sub} podem estar desatualizados. Recomendamos sincronizar.`,
    action: 'Atualizar agora',
  },
  empty: {
    bg: 'bg-bg-surface', border: 'border-border', text: 'text-text-muted', icon: '○',
    message: (sub) => `Nenhum dado de ${sub} encontrado. Sincronize para importar.`,
    action: 'Sincronizar',
  },
  error: {
    bg: 'bg-red-500/8', border: 'border-red-500/25', text: 'text-red-400', icon: '✕',
    message: (sub) => `Erro ao obter dados de ${sub}. A integração pode estar com problemas.`,
    action: 'Tentar novamente',
  },
}

export default function DataQualityBanner({ health, subdomain, onSync, syncing }: Props) {
  if (!health || health === 'fresh') return null

  const cfg = CONFIG[health]
  return (
    <div className={`${cfg.bg} border ${cfg.border} rounded-lg px-4 py-2.5 flex items-center justify-between gap-3`}>
      <div className="flex items-center gap-2 min-w-0">
        <span className={`${cfg.text} text-sm shrink-0`}>{cfg.icon}</span>
        <p className={`${cfg.text} text-xs`}>{cfg.message(subdomain)}</p>
      </div>
      {cfg.action && onSync && (
        <button
          onClick={onSync}
          disabled={syncing}
          className={`${cfg.text} text-xs font-medium px-3 py-1 rounded-md border ${cfg.border} hover:opacity-80 transition-opacity disabled:opacity-40 shrink-0`}
        >
          {syncing ? 'Sincronizando...' : cfg.action}
        </button>
      )}
    </div>
  )
}
