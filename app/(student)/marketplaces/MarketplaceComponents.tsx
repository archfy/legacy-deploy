'use client'

import { useState, useRef } from 'react'
import { formatBRL } from '@/lib/marketplaces/utils'
import type { SortKey, SortDir } from './marketplace-ui-types'

/* ═══════════════ Subcomponents ═══════════════ */

function SectionTitle({ title }: { title: string }) {
  return <h2 className="text-base font-semibold text-text-primary mt-2">{title}</h2>
}

function KPICard({ label, value, negative }: { label: string; value: string; negative?: boolean }) {
  return (
    <div className="bg-bg-card border border-border rounded-xl p-4">
      <p className="text-xs text-text-muted mb-1">{label}</p>
      <p className={`text-lg font-bold ${negative ? 'text-red-400' : 'text-text-primary'}`}>{value}</p>
    </div>
  )
}

function InfoTooltip({ text }: { text: string }) {
  const [show, setShow] = useState(false)
  return (
    <span className="relative inline-block">
      <span
        className="cursor-help text-text-muted/60 hover:text-text-muted transition-colors"
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
      >
        <svg className="w-3.5 h-3.5 inline" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4M12 8h.01" />
        </svg>
      </span>
      {show && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-[#1a1a1a] text-white text-[11px] leading-snug rounded-lg shadow-xl max-w-[250px] w-max z-50 pointer-events-none">
          {text}
          <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#1a1a1a]" />
        </span>
      )}
    </span>
  )
}

function SourceBadge({ type }: { type: 'auto' | 'manual' }) {
  return type === 'auto' ? (
    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
      Automático
    </span>
  ) : (
    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-yellow-500/15 text-yellow-400 border border-yellow-500/20">
      Manual
    </span>
  )
}

function AutoCostCard({ label, value, tooltip }: { label: string; value: number; tooltip: string }) {
  return (
    <div className="bg-bg-card border border-border rounded-xl p-4">
      <div className="flex items-start justify-between gap-1 mb-1">
        <p className="text-xs text-text-muted leading-tight">{label}</p>
        <div className="flex items-center gap-1 shrink-0">
          <InfoTooltip text={tooltip} />
          <SourceBadge type="auto" />
        </div>
      </div>
      <p className="text-lg font-bold text-red-400">-{formatBRL(value)}</p>
    </div>
  )
}

function ManualCostCard({
  label,
  value,
  tooltip,
  onSave,
}: {
  label: string
  value: number
  tooltip: string
  onSave: (v: number) => void
}) {
  const [editing, setEditing] = useState(false)
  const [input, setInput] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  function startEdit() {
    setInput(value > 0 ? value.toString() : '')
    setEditing(true)
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  function handleSave() {
    const parsed = parseFloat(input.replace(',', '.')) || 0
    onSave(parsed)
    setEditing(false)
  }

  function handleCancel() {
    setEditing(false)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') handleSave()
    if (e.key === 'Escape') handleCancel()
  }

  return (
    <div className="bg-bg-card border border-border rounded-xl p-4 group">
      <div className="flex items-start justify-between gap-1 mb-1">
        <p className="text-xs text-text-muted leading-tight">{label}</p>
        <div className="flex items-center gap-1 shrink-0">
          <InfoTooltip text={tooltip} />
          <SourceBadge type="manual" />
        </div>
      </div>

      {editing ? (
        <div className="flex items-center gap-1.5 mt-1">
          <span className="text-sm text-text-muted">R$</span>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            className="w-full bg-bg-surface border border-border rounded px-2 py-1 text-sm text-text-primary outline-none focus:border-brand-gold"
            placeholder="0,00"
          />
          <button onClick={handleSave} className="text-emerald-400 hover:text-emerald-300 shrink-0" title="Salvar">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </button>
          <button onClick={handleCancel} className="text-red-400 hover:text-red-300 shrink-0" title="Cancelar">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between">
          {value > 0 ? (
            <p className="text-lg font-bold text-red-400">-{formatBRL(value)}</p>
          ) : (
            <button onClick={startEdit} className="text-sm text-text-muted/60 hover:text-text-muted flex items-center gap-1 transition-colors">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
              Clique para adicionar
            </button>
          )}
          {value > 0 && (
            <button
              onClick={startEdit}
              className="opacity-0 group-hover:opacity-100 text-text-muted/60 hover:text-text-muted transition-all"
              title="Editar"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function TotalCostCard({ totalAll, totalAuto, totalManual }: { totalAll: number; totalAuto: number; totalManual: number }) {
  const [showBreakdown, setShowBreakdown] = useState(false)
  return (
    <div
      className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 relative"
      onMouseEnter={() => setShowBreakdown(true)}
      onMouseLeave={() => setShowBreakdown(false)}
    >
      <p className="text-xs text-text-muted mb-1 font-semibold">CUSTO TOTAL</p>
      <p className="text-lg font-bold text-red-400">-{formatBRL(totalAll)}</p>
      {showBreakdown && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-[#1a1a1a] text-white text-[11px] rounded-lg shadow-xl w-max z-50 pointer-events-none space-y-0.5">
          <div className="flex justify-between gap-4">
            <span className="text-emerald-400">Automático:</span>
            <span>-{formatBRL(totalAuto)}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-yellow-400">Manual:</span>
            <span>-{formatBRL(totalManual)}</span>
          </div>
          <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#1a1a1a]" />
        </div>
      )}
    </div>
  )
}

function SortableHeader({ label, sortKey, current, onSort, align }: {
  label: string; sortKey: SortKey; current: { key: SortKey; dir: SortDir }; onSort: (k: SortKey) => void; align?: string
}) {
  const active = current.key === sortKey
  return (
    <th
      className={`pb-2 pr-2 text-xs font-medium cursor-pointer select-none hover:opacity-80 transition-opacity ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : ''}`}
      onClick={() => onSort(sortKey)}
    >
      {label}
      {active && <span className="ml-0.5">{current.dir === 'asc' ? '↑' : '↓'}</span>}
    </th>
  )
}

function ListingTypeBadge({ type }: { type: string | null }) {
  if (!type) return <span className="text-text-muted text-xs">—</span>
  const map: Record<string, { label: string; cls: string }> = {
    gold_pro: { label: 'Premium', cls: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/20' },
    gold_special: { label: 'Clássico', cls: 'bg-blue-500/15 text-blue-400 border-blue-500/20' },
    gold: { label: 'Ouro', cls: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/20' },
  }
  const m = map[type] || { label: type.replace(/_/g, ' '), cls: 'bg-bg-surface text-text-muted border-border' }
  return <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${m.cls}`}>{m.label}</span>
}

function HealthBar({ value }: { value: number }) {
  const pct = Math.round(value * 100)
  const color = pct >= 80 ? 'bg-emerald-400' : pct >= 60 ? 'bg-yellow-400' : 'bg-red-400'
  const textColor = pct >= 80 ? 'text-emerald-400' : pct >= 60 ? 'text-yellow-400' : 'text-red-400'
  return (
    <div className="flex items-center gap-1.5 justify-center">
      <div className="w-12 h-1.5 bg-bg-surface rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`text-[10px] font-mono ${textColor}`}>{pct}%</span>
    </div>
  )
}

function ResultCard({ label, value, color, note }: { label: string; value: string; color: 'green' | 'yellow' | 'red'; note?: string }) {
  const colorMap = {
    green: { bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', text: 'text-emerald-400' },
    yellow: { bg: 'bg-yellow-500/10', border: 'border-yellow-500/30', text: 'text-yellow-400' },
    red: { bg: 'bg-red-500/10', border: 'border-red-500/30', text: 'text-red-400' },
  }
  const c = colorMap[color]
  return (
    <div className={`rounded-xl p-5 border ${c.bg} ${c.border}`}>
      <p className="text-xs text-text-muted mb-1">{label}</p>
      <p className={`text-2xl font-bold ${c.text}`}>{value}</p>
      {note && <p className="text-[10px] text-text-muted/60 mt-1">{note}</p>}
    </div>
  )
}


export { SectionTitle, KPICard, InfoTooltip, SourceBadge, AutoCostCard, ManualCostCard, TotalCostCard, SortableHeader, ListingTypeBadge, HealthBar, ResultCard }
