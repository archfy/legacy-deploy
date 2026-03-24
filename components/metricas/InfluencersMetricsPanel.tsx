'use client'
import type { ViewType } from '@/lib/influencers/formats'
import InfluencersTab from '@/app/(student)/metricas/InfluencersTab'

/** Thin wrapper that mounts InfluencersTab inside the Métricas context. */
export function InfluencersMetricsPanel({ workspaceId, yampiConnected, hasGa4, initialView, viewKey }: {
  workspaceId: string; yampiConnected: boolean; hasGa4: boolean; initialView: ViewType; viewKey: string
}) {
  return <InfluencersTab key={viewKey} workspaceId={workspaceId} yampiConnected={yampiConnected} hasGa4={hasGa4} initialView={initialView} />
}
