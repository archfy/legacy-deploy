"use client"

import { useState } from 'react'

type WatchlistFormProps = {
  onSubmit: (data: { name: string; description: string }) => Promise<void>
  loading?: boolean
}

export default function WatchlistForm({ onSubmit, loading }: WatchlistFormProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const handleSubmit = async () => {
    if (!name.trim() || loading) return
    await onSubmit({ name: name.trim(), description: description.trim() })
    setName('')
    setDescription('')
  }

  return (
    <div className="flex items-end gap-2">
      <div className="flex-1 space-y-1">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nome da watchlist..."
          className="w-full px-3 py-1.5 rounded-lg border border-border bg-bg-surface text-sm text-text-primary"
          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descrição (opcional)"
          className="w-full px-3 py-1.5 rounded-lg border border-border bg-bg-surface text-xs text-text-secondary"
        />
      </div>
      <button
        onClick={handleSubmit}
        disabled={loading || !name.trim()}
        className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-50 shrink-0"
      >
        {loading ? 'Criando...' : 'Criar'}
      </button>
    </div>
  )
}
