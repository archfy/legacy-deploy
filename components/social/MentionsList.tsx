"use client"

import PostCard from './PostCard'

type MentionItem = {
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
}

type Props = {
  mentions: MentionItem[]
  loading?: boolean
  onSelect?: (mention: MentionItem) => void
}

export default function MentionsList({ mentions, loading, onSelect }: Props) {
  if (loading) return <p className="text-sm text-text-muted">Carregando menções...</p>

  if (mentions.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-text-muted">Nenhuma menção encontrada.</p>
        <p className="text-xs text-text-muted mt-1">Configure watchlists para monitorar menções automaticamente.</p>
      </div>
    )
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {mentions.map((m) => (
        <PostCard
          key={m.id}
          id={m.id}
          thumbnail_url={m.thumbnail_url}
          caption={m.caption}
          username={m.username}
          mention_type={m.mention_type}
          sentiment={m.sentiment}
          platform={m.platform}
          timestamp={m.timestamp}
          like_count={m.like_count}
          comments_count={m.comments_count}
          onClick={() => onSelect?.(m)}
        />
      ))}
    </div>
  )
}
