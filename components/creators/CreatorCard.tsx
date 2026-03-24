"use client"

import Image from 'next/image'
import CreatorHealthBadge from './CreatorHealthBadge'

type Creator = {
  id: string
  canonical_name: string
  primary_platform: string
  primary_handle: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  is_active: boolean
}

type HealthInfo = { score: number; tier: string } | null

type Props = {
  creator: Creator
  health: HealthInfo
  onClick?: (id: string) => void
}

const PLATFORM_ICONS: Record<string, string> = {
  instagram: '📸',
  tiktok: '🎵',
  youtube: '🎬',
  twitter: '🐦',
}

export default function CreatorCard({ creator, health, onClick }: Props) {
  return (
    <button
      type="button"
      onClick={() => onClick?.(creator.id)}
      className="w-full text-left rounded-xl border border-gray-200 bg-white p-4 shadow-sm hover:shadow-md transition-shadow"
    >
      <div className="flex items-start gap-3">
        {/* Avatar */}
        <div className="relative flex-shrink-0 w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center text-lg overflow-hidden">
          {creator.avatar_url ? (
            <Image src={creator.avatar_url} alt={creator.canonical_name} fill className="object-cover" />
          ) : (
            <span>{creator.canonical_name.charAt(0).toUpperCase()}</span>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-gray-900 truncate">
              {creator.display_name ?? creator.canonical_name}
            </h3>
            {health && <CreatorHealthBadge score={health.score} tier={health.tier} />}
          </div>

          <p className="text-xs text-gray-500 mt-0.5">
            {PLATFORM_ICONS[creator.primary_platform] ?? '🌐'}{' '}
            @{creator.primary_handle} · {creator.primary_platform}
          </p>

          {creator.bio && (
            <p className="text-xs text-gray-600 mt-1 line-clamp-2">{creator.bio}</p>
          )}
        </div>
      </div>
    </button>
  )
}
