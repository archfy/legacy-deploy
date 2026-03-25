"use client"

import { Suspense } from 'react'
import { useParams } from 'next/navigation'
import Image from 'next/image'
import CreatorHealthBadge from '@/components/creators/CreatorHealthBadge'
import CreatorMediaKitPanel from '@/components/creators/CreatorMediaKitPanel'
import { useCreatorDetail } from '@/lib/hooks/useCreatorDetail'
import { useWorkspaceContext } from '@/lib/workspace-context'

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

function CreatorDetailContent() {
  const params = useParams()
  const creatorId = params.id as string

  const { workspaceId } = useWorkspaceContext()

  const {
    creator, health, mediaKit, loading,
    computing, generating, computeHealth, generateKit,
  } = useCreatorDetail(creatorId, workspaceId)

  if (loading) return <p className="text-sm text-gray-500 py-4">Carregando...</p>
  if (!creator) return <p className="text-sm text-red-500 py-4">Creator não encontrado.</p>

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div className="relative flex-shrink-0 w-16 h-16 rounded-full bg-gray-200 flex items-center justify-center text-2xl overflow-hidden">
          {creator.avatar_url ? (
            <Image src={creator.avatar_url} alt={creator.canonical_name} fill className="object-cover" />
          ) : (
            <span>{creator.canonical_name.charAt(0).toUpperCase()}</span>
          )}
        </div>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-gray-900">
            {creator.display_name ?? creator.canonical_name}
          </h1>
          <p className="text-sm text-gray-500">
            @{creator.primary_handle} · {creator.primary_platform}
            {creator.country && ` · ${creator.country}`}
          </p>
          {creator.bio && <p className="text-sm text-gray-600 mt-1">{creator.bio}</p>}
          <div className="flex items-center gap-2 mt-2">
            {health && <CreatorHealthBadge score={health.score} tier={health.tier} />}
            <button type="button" onClick={computeHealth} disabled={computing} className="text-xs text-blue-600 hover:underline disabled:opacity-50">
              {computing ? 'Calculando...' : '↻ Recalcular health'}
            </button>
          </div>
        </div>
      </div>

      {/* Platform profiles */}
      {creator.platform_profiles.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-gray-700 mb-2">Perfis por plataforma</h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {creator.platform_profiles.map(pp => (
              <div key={pp.id} className="rounded-lg border border-gray-200 bg-white p-3">
                <p className="text-sm font-medium text-gray-900">@{pp.handle}</p>
                <p className="text-xs text-gray-500 mb-2">{pp.platform}</p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <span className="text-gray-500">Seguidores</span>
                  <span className="font-medium text-right">{formatNumber(pp.followers_count)}</span>
                  <span className="text-gray-500">Engajamento</span>
                  <span className="font-medium text-right">{pp.engagement_rate.toFixed(1)}%</span>
                  <span className="text-gray-500">Avg views</span>
                  <span className="font-medium text-right">{formatNumber(pp.avg_views)}</span>
                  <span className="text-gray-500">Avg likes</span>
                  <span className="font-medium text-right">{formatNumber(pp.avg_likes)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Health signals */}
      {health?.signals_json && (
        <div>
          <h2 className="text-sm font-semibold text-gray-700 mb-2">Sinais de Health</h2>
          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {Object.entries(health.signals_json).map(([key, val]) => (
              <div key={key} className="rounded-lg bg-gray-50 p-2.5 text-center">
                <p className="text-lg font-bold text-gray-900 tabular-nums">{val}</p>
                <p className="text-xs text-gray-500">{key.replace(/_/g, ' ')}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Media Kit */}
      <div>
        <h2 className="text-sm font-semibold text-gray-700 mb-2">Media Kit</h2>
        <CreatorMediaKitPanel kit={mediaKit} onGenerate={generateKit} generating={generating} />
      </div>
    </div>
  )
}

export default function CreatorDetailPage() {
  return (
    <Suspense fallback={<p className="text-sm text-gray-500 py-4">Carregando...</p>}>
      <CreatorDetailContent />
    </Suspense>
  )
}
