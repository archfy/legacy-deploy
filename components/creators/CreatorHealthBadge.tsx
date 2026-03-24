"use client"

type Props = {
  score: number
  tier: string
}

const TIER_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  excellent: { bg: 'bg-emerald-100', text: 'text-emerald-800', label: 'Excelente' },
  good:      { bg: 'bg-blue-100',    text: 'text-blue-800',    label: 'Bom' },
  average:   { bg: 'bg-yellow-100',  text: 'text-yellow-800',  label: 'Médio' },
  poor:      { bg: 'bg-red-100',     text: 'text-red-800',     label: 'Baixo' },
  unknown:   { bg: 'bg-gray-100',    text: 'text-gray-600',    label: 'Sem dados' },
}

export default function CreatorHealthBadge({ score, tier }: Props) {
  const t = TIER_COLORS[tier] ?? TIER_COLORS.unknown
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${t.bg} ${t.text}`}>
      <span className="tabular-nums">{score}</span>
      <span>·</span>
      <span>{t.label}</span>
    </span>
  )
}
