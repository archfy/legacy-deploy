"use client"

const TYPE_ICONS: Record<string, string> = { creator: '👤', mention: '💬', post: '📸', ad: '📢', campaign: '🎯', alert: '⚠️' }
const PRIORITY_COLORS: Record<string, string> = { critical: 'border-red-400', high: 'border-orange-400', medium: 'border-blue-300', low: 'border-gray-300' }

type Props = {
  id: string; title: string; subtitle?: string | null; entityType: string
  priority: string; score: number; onClick?: (id: string) => void
}

export default function PipelineCard({ id, title, subtitle, entityType, priority, score, onClick }: Props) {
  return (
    <button type="button" onClick={() => onClick?.(id)}
      className={`w-full text-left rounded-lg border-l-4 bg-white p-3 shadow-sm hover:shadow-md transition-shadow ${PRIORITY_COLORS[priority] ?? 'border-gray-300'}`}>
      <div className="flex items-start gap-2">
        <span className="text-base">{TYPE_ICONS[entityType] ?? '📋'}</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate">{title}</p>
          {subtitle && <p className="text-xs text-gray-500 truncate">{subtitle}</p>}
        </div>
        {score > 0 && <span className="text-xs font-bold text-gray-600 tabular-nums">{score}</span>}
      </div>
    </button>
  )
}
