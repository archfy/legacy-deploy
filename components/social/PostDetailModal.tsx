/* eslint-disable @next/next/no-img-element */
"use client"

import type { Mention } from '@/lib/social-listening/types'

type Props = {
  mention: Mention | null
  onClose: () => void
}

export default function PostDetailModal({ mention, onClose }: Props) {
  if (!mention) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="bg-bg-surface border border-border rounded-2xl max-w-2xl w-full mx-4 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div>
            {mention.username && <h3 className="text-sm font-semibold text-text-primary">@{mention.username}</h3>}
            <p className="text-xs text-text-muted">{mention.platform} · {mention.mention_type}</p>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-text-primary text-lg">✕</button>
        </div>

        {/* Image */}
        {mention.thumbnail_url && (
          <div className="bg-black">
            <img src={mention.thumbnail_url} alt="" className="w-full max-h-96 object-contain" />
          </div>
        )}

        {/* Body */}
        <div className="p-4 space-y-3">
          {mention.caption && <p className="text-sm text-text-secondary whitespace-pre-wrap">{mention.caption}</p>}

          <div className="flex items-center gap-2 flex-wrap">
            {mention.sentiment && (
              <span className={`px-2 py-0.5 rounded text-xs ${
                mention.sentiment === 'positive' ? 'bg-emerald-500/20 text-emerald-400' :
                mention.sentiment === 'negative' ? 'bg-red-500/20 text-red-400' :
                'bg-zinc-500/20 text-zinc-400'
              }`}>
                {mention.sentiment}
              </span>
            )}
            {mention.matched_term && (
              <span className="px-2 py-0.5 rounded text-xs bg-indigo-500/20 text-indigo-400">
                {mention.matched_term}
              </span>
            )}
          </div>

          <div className="flex items-center gap-4 text-xs text-text-muted pt-2">
            <span>❤ {mention.like_count}</span>
            <span>💬 {mention.comments_count}</span>
            {mention.timestamp && <span>{new Date(mention.timestamp).toLocaleString('pt-BR')}</span>}
          </div>

          {mention.permalink && (
            <a href={mention.permalink} target="_blank" rel="noopener noreferrer"
               className="text-xs text-indigo-400 hover:underline">
              Ver no {mention.platform} →
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
