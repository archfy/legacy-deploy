"use client"

import FiltersSidebar from './FiltersSidebar'

const MENTION_TYPES = [
  { value: 'keyword', label: 'Keyword' },
  { value: 'brand', label: 'Marca' },
  { value: 'creator', label: 'Creator' },
  { value: 'hashtag', label: 'Hashtag' },
  { value: 'tag', label: 'Tag' },
]

const SENTIMENTS = [
  { value: 'positive', label: 'Positivo' },
  { value: 'negative', label: 'Negativo' },
  { value: 'neutral', label: 'Neutro' },
]

type Props = {
  typeFilter: string
  sentimentFilter: string
  onTypeChange: (v: string) => void
  onSentimentChange: (v: string) => void
  onClear: () => void
}

export default function MentionsFilters({
  typeFilter, sentimentFilter, onTypeChange, onSentimentChange, onClear,
}: Props) {
  return (
    <FiltersSidebar
      mentionTypes={MENTION_TYPES}
      sentiments={SENTIMENTS}
      selectedType={typeFilter}
      selectedSentiment={sentimentFilter}
      onTypeChange={onTypeChange}
      onSentimentChange={onSentimentChange}
      onClear={onClear}
    />
  )
}
