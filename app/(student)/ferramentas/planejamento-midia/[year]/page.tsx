import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { resolveWorkspace } from '@/lib/resolve-workspace'
import { getOrCreateMediaPlan, getMediaPlanMetrics } from '@/app/actions/media-plan'
import type { Json, MediaPlanMetric } from '@/lib/types/database'
import PlannerClient from '../PlannerClient'

interface Props {
  params: Promise<{ year: string }>
  searchParams: Promise<{ tab?: string }>
}

export default async function PlanejamentoMidiaYearPage({ params, searchParams }: Props) {
  const { year: yearParam } = await params
  const { tab } = await searchParams
  const year = parseInt(yearParam, 10)
  if (isNaN(year) || year < 2020 || year > 2040) redirect('/ferramentas/planejamento-midia')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Get active workspace (com suporte a impersonação admin)
  const resolvedWs = await resolveWorkspace(user.id)

  if (!resolvedWs) {
    return (
      <div className="bg-bg-card border border-border rounded-xl p-16 text-center">
        <p className="text-text-muted">Nenhum workspace ativo encontrado.</p>
      </div>
    )
  }

  const workspaceId = resolvedWs.id

  // Get or create plan for this year
  const planResult = await getOrCreateMediaPlan(workspaceId, year)
  if (planResult.error || !planResult.plan) {
    return (
      <div className="bg-bg-card border border-border rounded-xl p-16 text-center">
        <p className="text-error">{planResult.error ?? 'Erro ao carregar planejador'}</p>
      </div>
    )
  }

  // Get metrics
  const metricsResult = await getMediaPlanMetrics(planResult.plan.id, workspaceId)
  const initialMetadata =
    planResult.plan.metadata && typeof planResult.plan.metadata === 'object' && !Array.isArray(planResult.plan.metadata)
      ? (planResult.plan.metadata as Record<string, Json>)
      : {}

  return (
    <PlannerClient
      planId={planResult.plan.id}
      workspaceId={workspaceId}
      year={year}
      initialMetrics={(metricsResult.metrics ?? []).map((m) => ({
        metric_key: m.metric_key,
        month: m.month,
        value_numeric: m.value_numeric,
        delta_pct: m.delta_pct,
        input_mode: m.input_mode,
        is_realizado: (m as MediaPlanMetric).is_realizado ?? false,
      }))}
      initialMetadata={initialMetadata}
      initialTab={tab === 'sales_forecast' ? 'sales_forecast' : 'midia_plan'}
    />
  )
}
