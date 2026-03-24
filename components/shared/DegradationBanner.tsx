'use client'

// ═══════════════════════════════════════════════════════════════════════
// DegradationBanner — renders flow-aware banners per dependency state
// Usage: <DegradationBanner flow={d.flows.report} labels={REPORT_LABELS} />
// ═══════════════════════════════════════════════════════════════════════

/** Generic flow readiness shape — compatible with both perf and inf domains */
type GenericFlowReadiness = {
  canProceed: boolean
  degraded: boolean
  blockers: { name: string; state: string; error?: string }[]
  warnings: { name: string; state: string; error?: string }[]
}

export type DependencyLabels = Record<string, {
  unavailable?: string
  degraded?: string
  not_configured?: string
  unauthorized?: string
  stale?: string
}>

type Props = {
  flow: GenericFlowReadiness
  labels: DependencyLabels
  className?: string
}

export function DegradationBanner({ flow, labels, className = '' }: Props) {
  if (!flow.degraded && flow.canProceed) return null

  const mergedLabels = { ...SHARED_DEPENDENCY_LABELS, ...labels }
  const banners: { level: 'error' | 'warn'; text: string }[] = []

  // Blockers → red
  for (const b of flow.blockers) {
    const depLabels = mergedLabels[b.name]
    const stateLabel = depLabels?.[b.state as keyof typeof depLabels]
    if (stateLabel) {
      banners.push({ level: 'error', text: stateLabel })
    } else if (b.error) {
      banners.push({ level: 'error', text: b.error })
    }
  }

  // Warnings → yellow
  for (const w of flow.warnings) {
    const depLabels = mergedLabels[w.name]
    const stateLabel = depLabels?.[w.state as keyof typeof depLabels]
    if (stateLabel) {
      banners.push({ level: 'warn', text: stateLabel })
    } else if (w.error) {
      banners.push({ level: 'warn', text: w.error })
    }
  }

  if (banners.length === 0) return null

  return (
    <div className={`space-y-2 ${className}`}>
      {banners.map((b, i) => (
        <div
          key={i}
          className={
            b.level === 'error'
              ? 'bg-red-500/5 border border-red-500/20 rounded-lg px-4 py-3 text-sm text-red-300'
              : 'bg-yellow-500/5 border border-yellow-500/20 rounded-lg px-4 py-3 text-sm text-yellow-300'
          }
        >
          {b.level === 'warn' && '⚠ '}{b.text}
        </div>
      ))}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════
// Pre-built label sets per domain
// ═══════════════════════════════════════════════════════════════════════

export const PERF_DASHBOARD_LABELS: DependencyLabels = {
  workspace_integrations: {
    not_configured: 'Nenhuma integração configurada. Conecte Meta, Google Ads ou Yampi para ver métricas.',
    unavailable: 'Erro ao carregar integrações. Tente recarregar a página.',
  },
  supabase_metrics_rpc: {
    unavailable: 'Erro ao consultar métricas. O serviço de dados está temporariamente indisponível.',
    stale: 'Os dados de métricas podem estar desatualizados. Uma atualização automática será feita em breve.',
  },
  ga4_attribution: {
    not_configured: 'GA4 não configurado. Conecte o Google Analytics para ver dados de sessões orgânicas.',
    unauthorized: 'Permissão do GA4 expirada. Reconecte o Google Analytics nas integrações.',
    degraded: 'Dados do GA4 podem estar desatualizados.',
    stale: 'Sincronização do GA4 já realizada nesta sessão.',
  },
}

export const PERF_GA4_SYNC_LABELS: DependencyLabels = {
  ga4_attribution: {
    not_configured: 'GA4 não está configurado. Conecte o Google Analytics nas integrações.',
    unauthorized: 'Token do GA4 expirado. Reconecte nas integrações.',
    stale: 'GA4 já sincronizado recentemente.',
  },
}

export const REPORT_LABELS: DependencyLabels = {
  supabase_metrics_rpc: {
    unavailable: 'Sem dados de métricas para gerar o relatório. Aguarde a sincronização.',
  },
  anthropic_report: {
    not_configured: 'Provedor de IA não configurado. O relatório será gerado em modo quantitativo.',
    degraded: 'O provedor de IA está degradado. O relatório será gerado em modo quantitativo (sem análise narrativa).',
    unavailable: 'Provedor de IA indisponível. O relatório será gerado em modo quantitativo.',
  },
}

export const INF_GA4_LABELS: DependencyLabels = {
  ga4_attribution: {
    not_configured: 'GA4 não configurado para influenciadores. Conecte o Google Analytics.',
    unauthorized: 'Permissão do GA4 expirada. Reconecte nas integrações.',
    degraded: 'Atribuição GA4 degradada — dados de sessões e conversões podem estar desatualizados.',
    unavailable: 'GA4 indisponível para atribuição.',
  },
  workspace_integrations: {
    unavailable: 'Nenhum influenciador com parâmetros UTM configurados para atribuição GA4.',
  },
}

export const INF_COUPON_LABELS: DependencyLabels = {
  yampi_coupon_api: {
    not_configured: 'Yampi não conectada. Conecte a Yampi para criar cupons de desconto.',
    unavailable: 'Yampi indisponível — criação de cupons temporariamente bloqueada.',
    degraded: 'Yampi degradada — a última operação falhou. Tente novamente.',
    unauthorized: 'Credenciais da Yampi inválidas. Reconecte nas integrações.',
  },
}

export const INF_ORDERS_LABELS: DependencyLabels = {
  yampi_orders_data: {
    not_configured: 'Yampi não conectada. Conecte para ver preview de pedidos por cupom.',
    unavailable: 'Yampi indisponível — preview de pedidos temporariamente bloqueado.',
  },
}

// ── Shared fallback labels for secondary dependencies ────────────────

export const SHARED_DEPENDENCY_LABELS: DependencyLabels = {
  goals_db: {
    unavailable: 'Erro ao acessar metas. O serviço de banco de dados está temporariamente indisponível.',
    degraded: 'Metas podem estar desatualizadas. Uma nova tentativa será feita automaticamente.',
    stale: 'Dados de metas podem estar desatualizados.',
  },
  workspace_members: {
    unavailable: 'Erro ao carregar membros do workspace. Tente recarregar a página.',
    degraded: 'Dados de membros podem estar desatualizados.',
    unauthorized: 'Sem permissão para acessar membros do workspace.',
  },
  integration_sync_data: {
    unavailable: 'Dados de sincronização indisponíveis. A integração pode precisar ser reconectada.',
    degraded: 'Dados de sincronização podem estar desatualizados. Tente sincronizar novamente.',
    stale: 'Última sincronização foi há mais tempo que o esperado.',
    not_configured: 'Nenhuma integração configurada para sincronização.',
  },
}
