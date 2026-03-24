"use client"

type WatchlistCardProps = {
  id: string
  name: string
  description?: string
  status: string
  keyword_count: number
  creator_count: number
  keywords?: Array<{ id: string; keyword: string }>
  onEdit?: () => void
  onArchive?: () => void
}

export default function WatchlistCard({
  name, description, status, keyword_count, creator_count, keywords, onEdit, onArchive,
}: WatchlistCardProps) {
  return (
    <div className="rounded-xl border border-border bg-bg-surface p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-text-primary">{name}</h3>
        <span className={`px-1.5 py-0.5 rounded text-[10px] ${
          status === 'active' ? 'bg-emerald-500/20 text-emerald-400' :
          status === 'paused' ? 'bg-yellow-500/20 text-yellow-400' :
          'bg-zinc-500/20 text-zinc-400'
        }`}>
          {status}
        </span>
      </div>

      {description && <p className="text-xs text-text-secondary line-clamp-2">{description}</p>}

      <div className="flex items-center gap-3 text-xs text-text-muted">
        <span>{keyword_count} keywords</span>
        <span>{creator_count} creators</span>
      </div>

      {keywords && keywords.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {keywords.map((k) => (
            <span key={k.id} className="px-1.5 py-0.5 rounded text-[10px] bg-indigo-500/10 text-indigo-400">
              {k.keyword}
            </span>
          ))}
        </div>
      )}

      {(onEdit || onArchive) && (
        <div className="flex items-center gap-2 pt-1">
          {onEdit && (
            <button onClick={onEdit} className="text-[10px] text-indigo-400 hover:underline">
              Editar
            </button>
          )}
          {onArchive && (
            <button onClick={onArchive} className="text-[10px] text-red-400 hover:underline">
              Arquivar
            </button>
          )}
        </div>
      )}
    </div>
  )
}
