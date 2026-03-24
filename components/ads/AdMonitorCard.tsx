"use client"

const PLATFORM_ICONS: Record<string, string> = { meta: '🔵', google: '🔴', tiktok: '🎵', other: '🌐' }
const STATUS_COLORS: Record<string, string> = { active: 'bg-green-100 text-green-700', paused: 'bg-yellow-100 text-yellow-700', ended: 'bg-gray-100 text-gray-600', removed: 'bg-red-100 text-red-700' }

type Props = {
  id: string; entityType: string; entityId: string; adPlatform: string
  campaignName: string | null; adName: string | null; status: string
  observedAt: string; onClick?: (id: string) => void
}

export default function AdMonitorCard({ id, entityType, entityId, adPlatform, campaignName, adName, status, observedAt, onClick }: Props) {
  return (
    <button type="button" onClick={() => onClick?.(id)}
      className="w-full text-left rounded-lg border border-gray-200 bg-white p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start gap-3">
        <span className="text-lg">{PLATFORM_ICONS[adPlatform] ?? '🌐'}</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate">{campaignName ?? 'Campanha sem nome'}</p>
          {adName && <p className="text-xs text-gray-500 truncate">{adName}</p>}
          <p className="text-xs text-gray-400 mt-1">{entityType} · {entityId}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[status] ?? 'bg-gray-100'}`}>{status}</span>
          <span className="text-xs text-gray-400 tabular-nums">{new Date(observedAt).toLocaleDateString('pt-BR')}</span>
        </div>
      </div>
    </button>
  )
}
