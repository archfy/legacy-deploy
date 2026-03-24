"use client"

import { useState } from 'react'

type Props = {
  onFilter: (filters: { platform?: string; search?: string }) => void
}

const PLATFORMS = [
  { value: '', label: 'Todas' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'twitter', label: 'Twitter' },
]

export default function CreatorFilters({ onFilter }: Props) {
  const [platform, setPlatform] = useState('')
  const [search, setSearch] = useState('')

  const handlePlatform = (val: string) => {
    setPlatform(val)
    onFilter({ platform: val || undefined, search: search || undefined })
  }

  const handleSearch = (val: string) => {
    setSearch(val)
    onFilter({ platform: platform || undefined, search: val || undefined })
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Search */}
      <input
        type="text"
        placeholder="Buscar creator..."
        value={search}
        onChange={(e) => handleSearch(e.target.value)}
        className="rounded-lg border border-gray-300 px-3 py-2 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500"
      />

      {/* Platform filter */}
      <div className="flex gap-1">
        {PLATFORMS.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => handlePlatform(p.value)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              platform === p.value
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  )
}
