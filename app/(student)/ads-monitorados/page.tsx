"use client"

import { useState, Suspense } from 'react'
import AdMonitorCard from '@/components/ads/AdMonitorCard'
import AdMonitorFilters from '@/components/ads/AdMonitorFilters'
import AdMonitorDetail from '@/components/ads/AdMonitorDetail'
import { useWorkspaceId } from '@/lib/hooks/useWorkspaceId'
import { useAdMonitor } from '@/lib/hooks/useAdMonitor'

type AdFlag = {
  id: string; entity_type: string; entity_id: string; ad_platform: string
  external_ad_id: string | null; campaign_name: string | null; adset_name: string | null
  ad_name: string | null; status: string; observed_at: string; metadata_json: Record<string, unknown>
}

function AdsContent() {
  const workspaceId = useWorkspaceId()
  const [platform, setPlatform] = useState('')
  const [entityType, setEntityType] = useState('')
  const [selected, setSelected] = useState<AdFlag | null>(null)
  const { flags, loading, unlinkFlag } = useAdMonitor(workspaceId, entityType)

  const filtered = platform ? flags.filter(f => f.ad_platform === platform) : flags

  const handleUnlink = (id: string) => {
    unlinkFlag(id)
    setSelected(null)
  }

  const stats = {
    total: flags.length,
    active: flags.filter(f => f.status === 'active').length,
    platforms: [...new Set(flags.map(f => f.ad_platform))].length,
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Ads Monitorados</h1>
          <p className="text-sm text-gray-500 mt-0.5">Vínculos entre entidades e anúncios em execução</p>
        </div>
        {!loading && flags.length > 0 && (
          <div className="flex gap-4 text-xs text-gray-500">
            <span><strong className="text-gray-900">{stats.total}</strong> vínculos</span>
            <span><strong className="text-green-600">{stats.active}</strong> ativos</span>
            <span><strong className="text-gray-900">{stats.platforms}</strong> plataformas</span>
          </div>
        )}
      </div>

      <AdMonitorFilters platform={platform} entityType={entityType} onPlatformChange={setPlatform} onEntityTypeChange={setEntityType} />

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="text-center space-y-2">
            <div className="w-8 h-8 border-2 border-blue-300 border-t-blue-600 rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-500">Carregando ads...</p>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 space-y-3">
          <p className="text-4xl">📢</p>
          <p className="text-sm text-gray-500">
            {flags.length === 0 ? 'Nenhum ad monitorado. Vincule entidades via API ou integração.' : 'Nenhum resultado para os filtros selecionados.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(f => (
            <AdMonitorCard key={f.id} id={f.id} entityType={f.entity_type} entityId={f.entity_id}
              adPlatform={f.ad_platform} campaignName={f.campaign_name} adName={f.ad_name}
              status={f.status} observedAt={f.observed_at} onClick={() => setSelected(f)} />
          ))}
        </div>
      )}

      <AdMonitorDetail flag={selected} open={!!selected} onClose={() => setSelected(null)} onUnlink={handleUnlink} />
    </div>
  )
}

export default function AdsMonitoradosPage() {
  return <Suspense fallback={<p className="text-sm text-gray-500 py-4">Carregando...</p>}><AdsContent /></Suspense>
}
