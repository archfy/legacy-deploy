"use client"

type FilterOption = { value: string; label: string }

type Props = {
  mentionTypes: FilterOption[]
  sentiments: FilterOption[]
  selectedType: string
  selectedSentiment: string
  onTypeChange: (v: string) => void
  onSentimentChange: (v: string) => void
  onClear: () => void
}

export default function FiltersSidebar({
  mentionTypes, sentiments,
  selectedType, selectedSentiment,
  onTypeChange, onSentimentChange, onClear,
}: Props) {
  const hasFilters = selectedType || selectedSentiment

  return (
    <div className="w-56 shrink-0 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider">Filtros</h3>
        {hasFilters && (
          <button onClick={onClear} className="text-[10px] text-indigo-400 hover:underline">Limpar</button>
        )}
      </div>

      {/* Mention Type */}
      <div className="space-y-1.5">
        <p className="text-xs text-text-muted">Tipo</p>
        <button
          onClick={() => onTypeChange('')}
          className={`block w-full text-left text-xs px-2 py-1 rounded ${!selectedType ? 'bg-indigo-500/20 text-indigo-400' : 'text-text-secondary hover:bg-bg-surface'}`}
        >
          Todos
        </button>
        {mentionTypes.map((t) => (
          <button
            key={t.value}
            onClick={() => onTypeChange(t.value)}
            className={`block w-full text-left text-xs px-2 py-1 rounded ${selectedType === t.value ? 'bg-indigo-500/20 text-indigo-400' : 'text-text-secondary hover:bg-bg-surface'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Sentiment */}
      <div className="space-y-1.5">
        <p className="text-xs text-text-muted">Sentimento</p>
        <button
          onClick={() => onSentimentChange('')}
          className={`block w-full text-left text-xs px-2 py-1 rounded ${!selectedSentiment ? 'bg-indigo-500/20 text-indigo-400' : 'text-text-secondary hover:bg-bg-surface'}`}
        >
          Todos
        </button>
        {sentiments.map((s) => (
          <button
            key={s.value}
            onClick={() => onSentimentChange(s.value)}
            className={`block w-full text-left text-xs px-2 py-1 rounded ${selectedSentiment === s.value ? 'bg-indigo-500/20 text-indigo-400' : 'text-text-secondary hover:bg-bg-surface'}`}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  )
}
