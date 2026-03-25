"use client"

import { useState, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import CreatorCard from '@/components/creators/CreatorCard'
import CreatorFilters from '@/components/creators/CreatorFilters'
import { useCreatorList } from '@/lib/hooks/useCreatorList'
import { useWorkspaceContext } from '@/lib/workspace-context'

function CreatorsContent() {
  const router = useRouter()
  const [filters, setFilters] = useState<{ platform?: string; search?: string }>({})

  const { workspaceId } = useWorkspaceContext()

  const { creators, healthMap, loading } = useCreatorList(workspaceId, filters.platform)

  const filtered = filters.search
    ? creators.filter(c => {
        const q = filters.search!.toLowerCase()
        return c.canonical_name.toLowerCase().includes(q) ||
               c.primary_handle.toLowerCase().includes(q) ||
               (c.display_name?.toLowerCase().includes(q) ?? false)
      })
    : creators

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">Creators</h1>
        <button
          type="button"
          onClick={() => router.push(`/creators/super-creators?workspace_id=${workspaceId}`)}
          className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-sm font-medium hover:bg-emerald-100"
        >
          ⭐ Super Creators
        </button>
      </div>

      <CreatorFilters onFilter={setFilters} />

      {loading ? (
        <p className="text-sm text-gray-500 py-4">Carregando creators...</p>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-gray-500 text-sm">
          Nenhum creator encontrado. Crie o primeiro na API ou integre via Social Listening.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <CreatorCard
              key={c.id}
              creator={c}
              health={healthMap[c.id] ?? null}
              onClick={(id) => router.push(`/creators/${id}?workspace_id=${workspaceId}`)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function CreatorsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-gray-500 py-4">Carregando creators...</p>}>
      <CreatorsContent />
    </Suspense>
  )
}
