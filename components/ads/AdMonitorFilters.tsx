"use client"

type Props = { platform: string; entityType: string; onPlatformChange: (v: string) => void; onEntityTypeChange: (v: string) => void }

const PLATFORMS = [{ value: '', label: 'Todas' }, { value: 'meta', label: 'Meta' }, { value: 'google', label: 'Google' }, { value: 'tiktok', label: 'TikTok' }]
const ENTITIES = [{ value: '', label: 'Todos' }, { value: 'creator', label: 'Creator' }, { value: 'mention', label: 'Menção' }, { value: 'post', label: 'Post' }]

export default function AdMonitorFilters({ platform, entityType, onPlatformChange, onEntityTypeChange }: Props) {
  return (
    <div className="flex flex-wrap gap-3">
      <div className="flex gap-1">
        {PLATFORMS.map(p => (
          <button key={p.value} type="button" onClick={() => onPlatformChange(p.value)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${platform === p.value ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex gap-1">
        {ENTITIES.map(e => (
          <button key={e.value} type="button" onClick={() => onEntityTypeChange(e.value)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${entityType === e.value ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
            {e.label}
          </button>
        ))}
      </div>
    </div>
  )
}
