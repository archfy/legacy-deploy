/* eslint-disable @next/next/no-img-element */
"use client"

type PostCardProps = {
  id: string
  thumbnail_url?: string | null
  caption?: string | null
  username?: string | null
  mention_type?: string | null
  sentiment?: string | null
  platform?: string
  timestamp?: string | null
  like_count?: number
  comments_count?: number
  onClick?: () => void
  selected?: boolean
}

const SENTIMENT_COLORS: Record<string, string> = {
  positive: 'bg-emerald-500/20 text-emerald-400',
  negative: 'bg-red-500/20 text-red-400',
  neutral: 'bg-zinc-500/20 text-zinc-400',
}

const TYPE_LABELS: Record<string, string> = {
  keyword: 'Keyword',
  brand: 'Marca',
  creator: 'Creator',
  hashtag: 'Hashtag',
  tag: 'Tag',
  comment: 'Comentário',
}

export default function PostCard({
  thumbnail_url, caption, username, mention_type, sentiment,
  platform, timestamp, like_count, comments_count, onClick, selected,
}: PostCardProps) {
  return (
    <div
      onClick={onClick}
      className={`group relative rounded-xl border transition-all cursor-pointer
        ${selected ? 'border-indigo-500 ring-1 ring-indigo-500/30' : 'border-border hover:border-border-hover'}
        bg-bg-surface overflow-hidden`}
    >
      {/* Thumbnail */}
      {thumbnail_url ? (
        <div className="aspect-square bg-zinc-900 overflow-hidden">
          <img src={thumbnail_url} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
        </div>
      ) : (
        <div className="aspect-square bg-zinc-800 flex items-center justify-center text-text-muted text-xs">
          Sem imagem
        </div>
      )}

      {/* Content */}
      <div className="p-3 space-y-2">
        {/* Username + Platform */}
        <div className="flex items-center justify-between">
          {username && <span className="text-xs font-medium text-text-primary truncate">@{username}</span>}
          {platform && <span className="text-[10px] text-text-muted uppercase">{platform}</span>}
        </div>

        {/* Caption excerpt */}
        {caption && (
          <p className="text-xs text-text-secondary line-clamp-2">{caption.substring(0, 120)}</p>
        )}

        {/* Tags row */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {mention_type && (
            <span className="px-1.5 py-0.5 rounded text-[10px] bg-indigo-500/20 text-indigo-400">
              {TYPE_LABELS[mention_type] ?? mention_type}
            </span>
          )}
          {sentiment && (
            <span className={`px-1.5 py-0.5 rounded text-[10px] ${SENTIMENT_COLORS[sentiment] ?? SENTIMENT_COLORS.neutral}`}>
              {sentiment}
            </span>
          )}
        </div>

        {/* Metrics */}
        <div className="flex items-center gap-3 text-[10px] text-text-muted">
          {like_count != null && <span>❤ {like_count}</span>}
          {comments_count != null && <span>💬 {comments_count}</span>}
          {timestamp && <span className="ml-auto">{new Date(timestamp).toLocaleDateString('pt-BR')}</span>}
        </div>
      </div>
    </div>
  )
}
