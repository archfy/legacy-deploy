/* eslint-disable @typescript-eslint/no-unused-vars */
'use client'

import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import Link from 'next/link'
import { RealizadoToggle } from '@/components/business-plan/RealizadoToggle'
import { VarianceBadge } from '@/components/business-plan/VarianceBadge'

type SFColumn = { key: string; label: string; months: number[]; color?: string }
type ForecastRow = {
  key: string
  label: string
  section: string
  editable: boolean
  format: 'currency' | 'number' | 'percent' | 'roas'
  field?: string
  highlight?: boolean
  resultColor?: 'gold' | 'profit'
  imported?: boolean // shows imported badge
  consolidadoOnly?: boolean // only in consolidado
}

const SF_MONTHS = [1,2,3,4,5,6,7,8,9,10,11,12]
const SF_MONTH_LABELS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']

// E-commerce rows
const ECOM_ROWS: ForecastRow[] = [
  { key: 'faturamento_bruto', label: 'Receita Faturada', section: 'faturamento', editable: true, format: 'currency', field: 'faturamento_bruto', imported: true },
  { key: 'pedidos', label: 'Pedidos Faturados', section: 'faturamento', editable: true, format: 'number', field: 'pedidos', imported: true },
  { key: 'ticket_medio', label: 'Ticket Medio', section: 'faturamento', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'imposto_pct', label: 'Impostos %', section: 'taxas', editable: true, format: 'percent', field: 'imposto_pct' },
  { key: 'imposto_rs', label: 'Impostos R$', section: 'taxas', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'taxas_pct', label: 'Taxas %', section: 'taxas', editable: true, format: 'percent', field: 'taxas_pct' },
  { key: 'taxas_rs', label: 'Taxas R$', section: 'taxas', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'cmv_pct', label: 'CMV %', section: 'cmv', editable: true, format: 'percent', field: 'cmv_pct' },
  { key: 'cmv_rs', label: 'CMV R$', section: 'cmv', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'investimento_midia', label: 'Investimento Midia', section: 'midia', editable: false, format: 'currency', resultColor: 'gold', imported: true },
  { key: 'roas', label: 'ROAS', section: 'midia', editable: false, format: 'roas', resultColor: 'gold' },
  { key: 'logistica_rs', label: 'Logistica R$', section: 'logistica', editable: true, format: 'currency', field: 'logistica_rs' },
  { key: 'faturamento_liquido', label: 'Faturamento Liquido', section: 'resultado', editable: false, format: 'currency', resultColor: 'gold', highlight: true },
  { key: 'lucro_apos_aquisicao', label: 'Lucro Apos Aquisicao', section: 'resultado', editable: false, format: 'currency', resultColor: 'profit', highlight: true },
]

// Marketplace rows (custom channels)
const MARKETPLACE_ROWS: ForecastRow[] = [
  { key: 'faturamento_bruto', label: 'Faturamento Bruto', section: 'faturamento', editable: true, format: 'currency', field: 'faturamento_bruto' },
  { key: 'pedidos', label: 'Pedidos', section: 'faturamento', editable: true, format: 'number', field: 'pedidos' },
  { key: 'ticket_medio', label: 'Ticket Medio', section: 'faturamento', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'comissao_marketplace_pct', label: 'Comissao Marketplace %', section: 'taxas', editable: true, format: 'percent', field: 'comissao_marketplace_pct' },
  { key: 'comissao_marketplace_rs', label: 'Comissao R$', section: 'taxas', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'imposto_pct', label: 'Impostos %', section: 'taxas', editable: true, format: 'percent', field: 'imposto_pct' },
  { key: 'imposto_rs', label: 'Impostos R$', section: 'taxas', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'cmv_pct', label: 'CMV %', section: 'taxas', editable: true, format: 'percent', field: 'cmv_pct' },
  { key: 'cmv_rs', label: 'CMV R$', section: 'taxas', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'logistica_rs', label: 'Logistica R$', section: 'logistica', editable: true, format: 'currency', field: 'logistica_rs' },
  { key: 'faturamento_liquido', label: 'Faturamento Liquido', section: 'resultado', editable: false, format: 'currency', resultColor: 'gold', highlight: true },
  { key: 'lucro_apos_aquisicao', label: 'Lucro Apos Aquisicao', section: 'resultado', editable: false, format: 'currency', resultColor: 'profit', highlight: true },
]

// Consolidado rows
const CONSOLIDADO_ROWS: ForecastRow[] = [
  { key: 'faturamento_bruto', label: 'Faturamento Bruto Total', section: 'faturamento', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'pedidos', label: 'Pedidos Total', section: 'faturamento', editable: false, format: 'number', resultColor: 'gold' },
  { key: 'ticket_medio', label: 'Ticket Medio', section: 'faturamento', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'imposto_rs', label: 'Impostos R$', section: 'taxas', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'taxas_rs', label: 'Taxas R$', section: 'taxas', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'comissao_marketplace_rs', label: 'Comissoes Marketplace R$', section: 'taxas', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'cmv_rs', label: 'CMV R$', section: 'cmv', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'cmv_pct', label: 'CMV %', section: 'cmv', editable: false, format: 'percent', resultColor: 'gold' },
  { key: 'cancelamento_pct', label: 'Cancelamentos %', section: 'cancelamento', editable: true, format: 'percent', field: 'cancelamento_pct', consolidadoOnly: true },
  { key: 'cancelamento_rs', label: 'Cancelamentos R$', section: 'cancelamento', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'logistica_rs', label: 'Logistica R$', section: 'logistica', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'investimento_midia', label: 'Investimento Midia Total', section: 'midia', editable: false, format: 'currency', resultColor: 'gold' },
  { key: 'roas', label: 'ROAS Consolidado', section: 'midia', editable: false, format: 'roas', resultColor: 'gold' },
  { key: 'faturamento_liquido', label: 'Faturamento Liquido', section: 'resultado', editable: false, format: 'currency', resultColor: 'gold', highlight: true },
  { key: 'lucro_apos_aquisicao', label: 'Lucro Apos Aquisicao', section: 'resultado', editable: false, format: 'currency', resultColor: 'profit', highlight: true },
]

const ECOM_SECTIONS = [
  { key: 'faturamento', label: 'FATURAMENTO', color: 'text-brand-gold' },
  { key: 'taxas', label: 'TAXAS & COMISSOES', color: 'text-yellow-400' },
  { key: 'cmv', label: 'CMV', color: 'text-orange-400' },
  { key: 'midia', label: 'MIDIA', color: 'text-blue-400' },
  { key: 'logistica', label: 'LOGISTICA', color: 'text-purple-400' },
  { key: 'resultado', label: 'RESULTADO', color: 'text-emerald-400' },
]

const MARKETPLACE_SECTIONS = [
  { key: 'faturamento', label: 'FATURAMENTO', color: 'text-brand-gold' },
  { key: 'taxas', label: 'TAXAS & COMISSOES', color: 'text-yellow-400' },
  { key: 'logistica', label: 'LOGISTICA', color: 'text-purple-400' },
  { key: 'resultado', label: 'RESULTADO', color: 'text-emerald-400' },
]

const CONSOLIDADO_SECTIONS = [
  { key: 'faturamento', label: 'FATURAMENTO', color: 'text-brand-gold' },
  { key: 'taxas', label: 'TAXAS & COMISSOES', color: 'text-yellow-400' },
  { key: 'cmv', label: 'CMV', color: 'text-orange-400' },
  { key: 'cancelamento', label: 'CANCELAMENTOS', color: 'text-red-400' },
  { key: 'logistica', label: 'LOGISTICA', color: 'text-purple-400' },
  { key: 'midia', label: 'MIDIA', color: 'text-blue-400' },
  { key: 'resultado', label: 'RESULTADO', color: 'text-emerald-400' },
]

type ForecastData = Record<string, Record<number, Record<string, number | null>>>

const ALL_FIELDS = [
  'faturamento_bruto', 'pedidos', 'investimento_midia', 'imposto_pct', 'cmv_pct',
  'taxas_pct', 'comissao_marketplace_pct', 'cancelamento_pct', 'logistica_rs',
  'ticket_medio', 'imposto_rs', 'cmv_rs', 'taxas_rs', 'comissao_marketplace_rs',
  'cancelamento_rs', 'faturamento_liquido', 'lucro_apos_aquisicao', 'roas',
  'imported_from_midia_plan',
]

type ForecastApiRow = {
  is_realizado?: boolean
  channel: string
  month: number
} & Record<string, unknown>

function parseForecast(f: ForecastApiRow): Record<string, number | null> {
  const r: Record<string, number | null> = {}
  for (const k of ALL_FIELDS) {
    r[k] = f[k] != null ? Number(f[k]) : null
  }
  return r
}

export default function SalesForecastTab({ workspaceId, year, isAdmin, showRealizado, onToggleRealizado, showRealizadoBanner, onDismissBanner }: { workspaceId: string; year: number; isAdmin?: boolean; showRealizado: boolean; onToggleRealizado: () => void; showRealizadoBanner?: boolean; onDismissBanner?: () => void }) {
  const [channel, setChannel] = useState('ecommerce')
  const [data, setData] = useState<ForecastData>({})
  const [realizadoData, setRealizadoData] = useState<ForecastData>({})
  const [loading, setLoading] = useState(true)
  const [savingCell, setSavingCell] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [importMsg, setImportMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [sfViewMode, setSfViewMode] = useState<'completo' | 'quarters'>('completo')
  const [addChannelOpen, setAddChannelOpen] = useState(false)
  const [newChannelName, setNewChannelName] = useState('')
  const [renamingChannel, setRenamingChannel] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')

  const loadData = useCallback(async () => {
    const r = await fetch(`/api/sales-forecast?workspace_id=${workspaceId}&year=${year}`)
    const json = await r.json()
    const map: ForecastData = {}
    const realMap: ForecastData = {}
    for (const f of json.forecasts || []) {
      const target = f.is_realizado ? realMap : map
      if (!target[f.channel]) target[f.channel] = {}
      target[f.channel][f.month] = parseForecast(f)
    }
    setData(map)
    setRealizadoData(realMap)
  }, [workspaceId, year])

  useEffect(() => {
    let cancelled = false

    async function hydrateData() {
      await loadData()
      if (!cancelled) {
        setLoading(false)
      }
    }

    void hydrateData()

    return () => {
      cancelled = true
    }
  }, [loadData])

  // Discover all channels from data
  const channels = useMemo(() => {
    const all = new Set(Object.keys(data))
    all.add('ecommerce')
    all.delete('consolidado')
    const sorted = ['ecommerce', ...Array.from(all).filter(c => c !== 'ecommerce').sort()]
    sorted.push('consolidado')
    return sorted
  }, [data])

  const isEcommerce = channel === 'ecommerce'
  const isConsolidado = channel === 'consolidado'
  const isMarketplace = !isEcommerce && !isConsolidado
  const otherChannels = channels.filter(c => c !== 'consolidado')

  async function handleImportMidia() {
    setImporting(true)
    setImportMsg(null)
    try {
      const res = await fetch('/api/sales-forecast/import-midia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, year }),
      })
      const json = await res.json()
      if (!res.ok) {
        setImportMsg({ type: 'err', text: json.error || 'Erro ao importar' })
      } else {
        setImportMsg({ type: 'ok', text: `${json.imported} meses importados do Midia Plan!` })
        await loadData()
      }
    } catch {
      setImportMsg({ type: 'err', text: 'Erro ao importar' })
    }
    setImporting(false)
    setTimeout(() => setImportMsg(null), 4000)
  }

  async function addChannel() {
    const name = newChannelName.trim()
    if (!name) return
    const slug = name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 50)
    if (!slug || slug === 'ecommerce' || slug === 'consolidado') return
    // Create an empty row for month 1 to register the channel
    await fetch('/api/sales-forecast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: workspaceId, year, month: 1, channel: slug }),
    })
    await loadData()
    setChannel(slug)
    setAddChannelOpen(false)
    setNewChannelName('')
  }

  async function deleteChannel(ch: string) {
    if (!confirm(`Remover canal "${ch}" e todos os dados?`)) return
    await fetch('/api/sales-forecast', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: workspaceId, year, channel: ch }),
    })
    if (channel === ch) setChannel('ecommerce')
    await loadData()
  }

  async function renameChannel(oldName: string, newName: string) {
    const slug = newName.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 50)
    if (!slug || slug === oldName || slug === 'ecommerce' || slug === 'consolidado') {
      setRenamingChannel(null)
      return
    }
    // Copy all data to new channel, delete old
    const oldData = data[oldName] || {}
    for (const [monthStr, fields] of Object.entries(oldData)) {
      const m = parseInt(monthStr)
      await fetch('/api/sales-forecast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, year, month: m, channel: slug, ...fields }),
      })
    }
    await fetch('/api/sales-forecast', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: workspaceId, year, channel: oldName }),
    })
    setChannel(slug)
    setRenamingChannel(null)
    await loadData()
  }

  const sfColumns = useMemo<SFColumn[]>(() => {
    if (sfViewMode === 'quarters') {
      return [
        { key: 'Q1', label: 'Q1', months: [1, 2, 3], color: '#3b82f6' },
        { key: 'Q2', label: 'Q2', months: [4, 5, 6], color: '#22c55e' },
        { key: 'Q3', label: 'Q3', months: [7, 8, 9], color: '#eab308' },
        { key: 'Q4', label: 'Q4', months: [10, 11, 12], color: '#ef4444' },
      ]
    }
    return SF_MONTHS.map((m, i) => ({ key: `m${m}`, label: SF_MONTH_LABELS[i], months: [m] }))
  }, [sfViewMode])

  // Compute derived value for a single channel (not consolidado)
  function getDisplayValue(ch: string, month: number, field: string): number | null {
    if (ch === 'consolidado') return getConsolidadoValue(month, field)
    const raw = data[ch]?.[month]
    if (!raw) return null
    const fb = raw.faturamento_bruto ?? 0
    const ped = raw.pedidos ?? 0
    const imp = raw.imposto_pct ?? 0
    const cmv = raw.cmv_pct ?? 0
    const inv = raw.investimento_midia ?? 0
    const taxas = raw.taxas_pct ?? 0
    const comMkt = raw.comissao_marketplace_pct ?? 0
    const cancel = raw.cancelamento_pct ?? 0
    const logist = raw.logistica_rs ?? 0

    switch (field) {
      case 'ticket_medio': return ped > 0 ? Math.round(fb / ped * 100) / 100 : null
      case 'imposto_rs': return Math.round(fb * imp / 100 * 100) / 100
      case 'taxas_rs': return Math.round(fb * taxas / 100 * 100) / 100
      case 'comissao_marketplace_rs': return Math.round(fb * comMkt / 100 * 100) / 100
      case 'cmv_rs': return Math.round(fb * cmv / 100 * 100) / 100
      case 'cancelamento_rs': return Math.round(fb * cancel / 100 * 100) / 100
      case 'faturamento_liquido': {
        if (ch === 'ecommerce') return Math.round(fb * (1 - imp/100 - taxas/100) * 100) / 100
        return Math.round(fb * (1 - imp/100 - comMkt/100) * 100) / 100
      }
      case 'lucro_apos_aquisicao': {
        if (ch === 'ecommerce') return Math.round((fb * (1 - imp/100 - taxas/100 - cmv/100) - inv - logist) * 100) / 100
        return Math.round((fb * (1 - imp/100 - comMkt/100 - cmv/100) - logist) * 100) / 100
      }
      case 'roas': return inv > 0 ? Math.round(fb / inv * 100) / 100 : null
      default: return raw[field] ?? null
    }
  }

  // Consolidado: aggregate all other channels
  function getConsolidadoValue(month: number, field: string): number | null {
    const consolData = data['consolidado']?.[month]

    // Manual consolidado-only fields
    if (field === 'cancelamento_pct') return consolData?.cancelamento_pct ?? null
    // Logistica is now sum of all channels
    if (field === 'logistica_rs') {
      let total = 0; let hasAny = false
      for (const ch of otherChannels) {
        const v = data[ch]?.[month]?.logistica_rs
        if (v != null) { total += Number(v); hasAny = true }
      }
      return hasAny ? Math.round(total * 100) / 100 : null
    }

    // Sum across all non-consolidado channels
    const sumField = (f: string) => {
      let total = 0; let hasAny = false
      for (const ch of otherChannels) {
        const v = getDisplayValue(ch, month, f)
        if (v !== null) { total += v; hasAny = true }
      }
      return hasAny ? total : null
    }

    if (field === 'faturamento_bruto' || field === 'pedidos' || field === 'imposto_rs' ||
        field === 'cmv_rs' || field === 'investimento_midia') {
      return sumField(field)
    }

    if (field === 'taxas_rs') {
      // Only from ecommerce
      return getDisplayValue('ecommerce', month, 'taxas_rs')
    }

    if (field === 'comissao_marketplace_rs') {
      let total = 0; let hasAny = false
      for (const ch of otherChannels) {
        if (ch === 'ecommerce') continue
        const v = getDisplayValue(ch, month, 'comissao_marketplace_rs')
        if (v !== null) { total += v; hasAny = true }
      }
      return hasAny ? total : null
    }

    if (field === 'ticket_medio') {
      const totalRev = sumField('faturamento_bruto')
      const totalOrd = sumField('pedidos')
      return totalOrd && totalOrd > 0 ? Math.round((totalRev ?? 0) / totalOrd * 100) / 100 : null
    }

    if (field === 'cmv_pct') {
      const totalCmvRs = sumField('cmv_rs')
      const totalRev = sumField('faturamento_bruto')
      return totalRev && totalRev > 0 ? Math.round((totalCmvRs ?? 0) / totalRev * 100 * 100) / 100 : null
    }

    if (field === 'cancelamento_rs') {
      const totalRev = sumField('faturamento_bruto')
      const cancelPct = consolData?.cancelamento_pct ?? 0
      return totalRev ? Math.round(totalRev * cancelPct / 100 * 100) / 100 : null
    }

    if (field === 'roas') {
      const totalRev = sumField('faturamento_bruto')
      const totalSpend = sumField('investimento_midia')
      return totalSpend && totalSpend > 0 ? Math.round((totalRev ?? 0) / totalSpend * 100) / 100 : null
    }

    if (field === 'faturamento_liquido') {
      const bruto = sumField('faturamento_bruto') ?? 0
      const impostos = sumField('imposto_rs') ?? 0
      const taxas = getDisplayValue('ecommerce', month, 'taxas_rs') ?? 0
      const comissoes = (() => { let t = 0; for (const ch of otherChannels) { if (ch === 'ecommerce') continue; t += getDisplayValue(ch, month, 'comissao_marketplace_rs') ?? 0 } return t })()
      const cancelPct = consolData?.cancelamento_pct ?? 0
      const cancelRs = Math.round(bruto * cancelPct / 100 * 100) / 100
      return Math.round((bruto - impostos - taxas - comissoes - cancelRs) * 100) / 100
    }

    if (field === 'lucro_apos_aquisicao') {
      const liquido = getConsolidadoValue(month, 'faturamento_liquido') ?? 0
      const cmv = sumField('cmv_rs') ?? 0
      const logistica = getConsolidadoValue(month, 'logistica_rs') ?? 0
      const midia = sumField('investimento_midia') ?? 0
      return Math.round((liquido - cmv - logistica - midia) * 100) / 100
    }

    return null
  }

  function getAnnual(ch: string, field: string, format: string): number | null {
    const values = SF_MONTHS.map(m => getDisplayValue(ch, m, field))
    const nonNull = values.filter(v => v !== null) as number[]
    if (nonNull.length === 0) return null
    if (format === 'percent' || format === 'roas') {
      return Math.round(nonNull.reduce((s, v) => s + v, 0) / nonNull.length * 100) / 100
    }
    return Math.round(nonNull.reduce((s, v) => s + v, 0) * 100) / 100
  }

  async function saveCell(ch: string, month: number, field: string, value: number | null) {
    const cellKey = `${ch}-${month}-${field}`
    setSavingCell(cellKey)

    setData(prev => {
      const next = { ...prev }
      if (!next[ch]) next[ch] = {}
      next[ch] = { ...next[ch] }
      next[ch][month] = { ...(next[ch][month] || {}), [field]: value }
      return next
    })

    try {
      await fetch('/api/sales-forecast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, year, month, channel: ch, [field]: value }),
      })
    } catch {}
    setSavingCell(null)
  }

  async function saveCellRealizado(ch: string, month: number, field: string, value: number | null) {
    setRealizadoData(prev => {
      const next = { ...prev }
      if (!next[ch]) next[ch] = {}
      next[ch] = { ...next[ch] }
      next[ch][month] = { ...(next[ch][month] || {}), [field]: value }
      return next
    })
    try {
      await fetch('/api/sales-forecast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, year, month, channel: ch, is_realizado: true, [field]: value }),
      })
    } catch {}
  }

  function fmtVal(v: number | null, format: string): string {
    if (v === null || v === undefined) return '-'
    if (format === 'currency') return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 0 })
    if (format === 'percent') return `${v.toFixed(1).replace('.', ',')}%`
    if (format === 'roas') return v > 0 ? `${v.toFixed(1)}x` : '-'
    if (format === 'number') return v.toLocaleString('pt-BR')
    return String(v)
  }

  const currentRows = isConsolidado ? CONSOLIDADO_ROWS : isEcommerce ? ECOM_ROWS : MARKETPLACE_ROWS
  const currentSections = isConsolidado ? CONSOLIDADO_SECTIONS : isEcommerce ? ECOM_SECTIONS : MARKETPLACE_SECTIONS

  const channelLabel = (ch: string) => {
    if (ch === 'ecommerce') return 'E-commerce'
    if (ch === 'consolidado') return 'Consolidado'
    return ch.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
  }

  return (
    <>
      {/* Connection banner */}
      <div className="mb-4 px-4 py-3 rounded-lg border border-brand-gold/20 bg-brand-gold/5 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C9971A" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
          <span className="text-text-secondary">
            <span className="font-medium text-brand-gold">Passo 1: Midia Plan</span> → <span className="font-medium text-brand-gold">Passo 2: Sales Forecast</span> → <Link href="/ferramentas/forecast" className="font-medium text-brand-gold hover:underline">Passo 3: DRE →</Link>
          </span>
        </div>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Sales Forecast {year}</h1>
          <p className="text-sm text-text-muted mt-1">Projecao de faturamento, custos e lucro por canal</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-0.5 bg-bg-card border border-border rounded-lg p-0.5">
            {(['completo', 'quarters'] as const).map((mode) => (
              <button key={mode} onClick={() => setSfViewMode(mode)}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors ${sfViewMode === mode ? 'bg-brand-gold text-bg-base font-medium' : 'text-text-muted hover:text-text-secondary'}`}>
                {mode === 'completo' ? 'Completo' : 'Quarters'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-bg-card border border-border rounded-lg">
            <Link href={isAdmin ? `?year=${year - 1}` : `/ferramentas/planejamento-midia/${year - 1}?tab=sales_forecast`}
              className="p-2 hover:bg-bg-hover rounded-l-lg transition-colors text-text-muted hover:text-text-primary">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6" /></svg>
            </Link>
            <span className="px-3 py-1.5 text-sm font-semibold text-text-primary">{year}</span>
            <Link href={isAdmin ? `?year=${year + 1}` : `/ferramentas/planejamento-midia/${year + 1}?tab=sales_forecast`}
              className="p-2 hover:bg-bg-hover rounded-r-lg transition-colors text-text-muted hover:text-text-primary">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6" /></svg>
            </Link>
          </div>

          <RealizadoToggle show={showRealizado} onToggle={onToggleRealizado} />

          {isEcommerce && !isConsolidado && (
            <button onClick={handleImportMidia} disabled={importing}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-purple-500/10 border border-purple-500/20 text-sm text-purple-400 hover:bg-purple-500/20 transition-colors disabled:opacity-50">
              {importing ? (
                <span className="w-3.5 h-3.5 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
              )}
              Importar do Midia Plan
            </button>
          )}
        </div>
      </div>

      {importMsg && (
        <div className={`mb-4 px-4 py-2.5 rounded-lg text-sm ${importMsg.type === 'ok' ? 'bg-green-500/10 border border-green-500/20 text-green-400' : 'bg-red-500/10 border border-red-500/20 text-red-400'}`}>
          {importMsg.text}
        </div>
      )}

      {/* Realizado info banner */}
      {showRealizado && showRealizadoBanner && (
        <div className="mb-4 px-4 py-3 rounded-lg border border-brand-gold/20 bg-brand-gold/5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-text-secondary">
            <span style={{ fontSize: 14 }}>&#x1F4DD;</span>
            Preencha os valores realizados manualmente. Em breve conectaremos as metricas automaticamente.
          </div>
          <button onClick={onDismissBanner} className="text-text-muted hover:text-text-primary text-xs px-2">&#x2715;</button>
        </div>
      )}

      {/* Channel tabs */}
      <div className="flex gap-1 bg-bg-card border border-border rounded-xl p-1 mb-4 flex-wrap">
        {channels.map(ch => (
          <div key={ch} className="relative group flex items-center">
            {renamingChannel === ch ? (
              <input
                autoFocus
                value={renameValue}
                onChange={e => setRenameValue(e.target.value)}
                onBlur={() => renameChannel(ch, renameValue)}
                onKeyDown={e => { if (e.key === 'Enter') renameChannel(ch, renameValue); if (e.key === 'Escape') setRenamingChannel(null) }}
                className="px-3 py-2 text-sm rounded-lg bg-bg-hover border border-brand-gold/40 text-text-primary outline-none"
                style={{ minWidth: 80 }}
              />
            ) : (
              <button
                onClick={() => setChannel(ch)}
                onDoubleClick={() => {
                  if (ch !== 'ecommerce' && ch !== 'consolidado') {
                    setRenamingChannel(ch)
                    setRenameValue(ch)
                  }
                }}
                className={`px-3 py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
                  channel === ch ? 'bg-brand-gold text-bg-base shadow-sm' : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                }`}
              >
                {channelLabel(ch)}
                {ch === 'consolidado' && <span className="text-[10px] ml-1 opacity-70">(soma)</span>}
              </button>
            )}
            {ch !== 'ecommerce' && ch !== 'consolidado' && channel !== ch && (
              <button
                onClick={() => deleteChannel(ch)}
                className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                style={{ fontSize: 10 }}
                title="Remover canal"
              >
                x
              </button>
            )}
          </div>
        ))}
        <button onClick={() => setAddChannelOpen(true)}
          className="px-3 py-2 text-sm font-medium rounded-lg text-brand-gold hover:bg-brand-gold/10 transition-colors cursor-pointer">
          + Adicionar
        </button>
      </div>

      {/* Add channel modal */}
      {addChannelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setAddChannelOpen(false)}>
          <div className="bg-bg-card border border-border rounded-xl p-6 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-text-primary mb-4">Adicionar Canal</h3>
            <input
              autoFocus
              value={newChannelName}
              onChange={e => setNewChannelName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addChannel() }}
              placeholder="Ex: Mercado Livre, Shopee, Amazon..."
              className="w-full px-3 py-2 rounded-lg bg-bg-base border border-border text-text-primary placeholder:text-text-muted outline-none focus:border-brand-gold/40 mb-4"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setAddChannelOpen(false)} className="px-4 py-2 text-sm text-text-muted hover:text-text-primary">Cancelar</button>
              <button onClick={addChannel} className="px-4 py-2 text-sm bg-brand-gold text-bg-base rounded-lg font-medium hover:bg-brand-gold-light">Adicionar</button>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-bg-card border border-border rounded-xl p-16 text-center">
          <div className="w-6 h-6 border-2 border-brand-gold border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      ) : (
        <div className="bg-bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border" style={{ background: 'linear-gradient(90deg, #0a1a0f, #0d2015)' }}>
                  <th className="sticky left-0 z-10 text-left px-4 py-3 font-semibold text-text-secondary min-w-[200px] border-r border-border" style={{ fontSize: 13, background: '#0a1a0f' }}>
                    Metrica
                  </th>
                  {sfColumns.map((col) => (
                    <th key={col.key} className="px-2 py-3 text-center font-medium min-w-[100px]" style={{ fontSize: 12, color: col.color || undefined }}>{col.label}</th>
                  ))}
                  <th className="px-3 py-3 text-center font-bold min-w-[120px] border-l border-border" style={{ fontSize: 13, color: '#c9a84c' }}>
                    Total/Media
                  </th>
                </tr>
              </thead>
              <tbody>
                {currentSections.map(section => {
                  const rows = currentRows.filter(r => r.section === section.key)
                  return (
                    <SFSectionGroup key={section.key} section={section} rows={rows} channel={channel}
                      getDisplayValue={getDisplayValue} getAnnual={getAnnual} fmtVal={fmtVal}
                      isConsolidado={isConsolidado} saveCell={saveCell} savingCell={savingCell}
                      columns={sfColumns} isImported={isEcommerce && data['ecommerce']?.[1]?.imported_from_midia_plan === 1}
                      showRealizado={showRealizado} realizadoData={realizadoData} saveCellRealizado={saveCellRealizado} />
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="mt-4 flex items-center gap-6 text-xs text-text-muted flex-wrap">
        <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-brand-gold" /> Editavel</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded text-emerald-400" style={{ fontSize: 10 }}>*</span> Verde = lucro positivo</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded text-red-400" style={{ fontSize: 10 }}>*</span> Vermelho = prejuizo</span>
        {isConsolidado && <span>Consolidado = soma de todos os canais (somente leitura exceto cancelamento)</span>}
      </div>
    </>
  )
}

// ============================================================
// Sales Forecast Section Group
// ============================================================

function SFSectionGroup({ section, rows, channel, getDisplayValue, getAnnual, fmtVal, isConsolidado, saveCell, savingCell, columns, isImported, showRealizado, realizadoData, saveCellRealizado }: {
  section: { key: string; label: string; color: string }
  rows: ForecastRow[]
  channel: string
  getDisplayValue: (ch: string, m: number, field: string) => number | null
  getAnnual: (ch: string, field: string, format: string) => number | null
  fmtVal: (v: number | null, format: string) => string
  isConsolidado: boolean
  saveCell: (ch: string, m: number, field: string, v: number | null) => void
  savingCell: string | null
  columns: SFColumn[]
  isImported?: boolean
  showRealizado?: boolean
  realizadoData?: ForecastData
  saveCellRealizado?: (ch: string, m: number, field: string, v: number | null) => void
}) {
  return (
    <>
      <tr className="border-t-2 border-border">
        <td colSpan={columns.length + 2} className="sticky left-0 z-10 px-4 py-3" style={{ background: '#0a1a0f' }}>
          <div className="flex items-center gap-2.5">
            <span className={`font-bold uppercase tracking-wider ${section.color}`} style={{ fontSize: 13 }}>{section.label}</span>
          </div>
        </td>
      </tr>
      {rows.map(row => (
        <SFRow key={row.key} row={row} channel={channel} getDisplayValue={getDisplayValue}
          getAnnual={getAnnual} fmtVal={fmtVal} isConsolidado={isConsolidado} saveCell={saveCell} savingCell={savingCell}
          columns={columns} isImported={isImported} showRealizado={showRealizado} realizadoData={realizadoData} saveCellRealizado={saveCellRealizado} />
      ))}
    </>
  )
}

// ============================================================
// Sales Forecast Row
// ============================================================

function SFRow({ row, channel, getDisplayValue, getAnnual, fmtVal, isConsolidado, saveCell, savingCell, columns, isImported, showRealizado, realizadoData, saveCellRealizado }: {
  row: ForecastRow
  channel: string
  getDisplayValue: (ch: string, m: number, field: string) => number | null
  getAnnual: (ch: string, field: string, format: string) => number | null
  fmtVal: (v: number | null, format: string) => string
  isConsolidado: boolean
  saveCell: (ch: string, m: number, field: string, v: number | null) => void
  savingCell: string | null
  columns: SFColumn[]
  isImported?: boolean
  showRealizado?: boolean
  realizadoData?: ForecastData
  saveCellRealizado?: (ch: string, m: number, field: string, v: number | null) => void
}) {
  const canEdit = row.editable && (isConsolidado ? !!row.consolidadoOnly : true)
  const annual = getAnnual(channel, row.key, row.format)
  const isProfit = row.resultColor === 'profit'
  const showImportBadge = row.imported && isImported

  // Manual realizado: value from realizadoData
  const showReal = showRealizado && !isConsolidado

  function getRealVal(month: number): number {
    return (realizadoData?.[channel]?.[month]?.[row.key] as number) ?? 0
  }

  function getRealAgg(months: number[]): number {
    if (row.format === 'percent' || row.format === 'roas') {
      const vals = months.map(m => getRealVal(m)).filter(v => v !== 0)
      return vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : 0
    }
    return months.reduce((s, m) => s + getRealVal(m), 0)
  }

  const annualReal = showReal ? getRealAgg(SF_MONTHS) : 0
  const realType = row.format === 'percent' ? 'pct' as const : row.format === 'roas' ? 'roas' as const : row.format === 'number' ? 'number' as const : 'currency' as const
  const realInvert = row.key.includes('imposto') || row.key.includes('taxas') || row.key.includes('cmv') || row.key.includes('investimento') || row.key.includes('comissao')

  function getQuarterValue(months: number[]): number | null {
    const values = months.map(m => getDisplayValue(channel, m, row.key)).filter(v => v !== null) as number[]
    if (values.length === 0) return null
    if (row.format === 'percent' || row.format === 'roas') {
      return Math.round(values.reduce((s, v) => s + v, 0) / values.length * 100) / 100
    }
    return Math.round(values.reduce((s, v) => s + v, 0) * 100) / 100
  }

  // Lucro row bg tint
  const lucroRealBg = row.key === 'lucro_apos_aquisicao' && showReal && annualReal !== 0
    ? (annualReal > 0 ? 'rgba(34,197,94,0.07)' : 'rgba(239,68,68,0.07)')
    : undefined

  return (
    <>
    <tr className={`border-t transition-colors ${canEdit ? 'hover:bg-bg-hover/30' : ''} ${row.highlight ? 'border-border' : 'border-border/40'}`}
      style={row.highlight ? { background: 'linear-gradient(90deg, #0a1a0f, #0d2015)' } : undefined}>
      <td className="sticky left-0 z-10 px-4 py-0 border-r border-border"
        style={{ background: row.highlight ? '#0a1a0f' : undefined, borderLeft: row.highlight ? '3px solid #c9a84c' : undefined }}>
        <div className="flex items-center gap-2">
          {canEdit && <span className="w-1.5 h-1.5 rounded-full bg-brand-gold shrink-0" />}
          <span className={row.highlight ? 'font-bold' : canEdit ? 'text-text-primary' : 'text-text-secondary'}
            style={{ fontSize: row.highlight ? 13 : 12, color: row.highlight && !isProfit ? '#c9a84c' : undefined }}>
            {row.label}
          </span>
          {showImportBadge && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-400 font-medium whitespace-nowrap">Midia Plan</span>
          )}
          {showReal && <span className="italic text-text-muted" style={{ fontSize: 9 }}>Prev</span>}
        </div>
      </td>
      {columns.map(col => {
        if (col.months.length === 1) {
          const m = col.months[0]
          const val = getDisplayValue(channel, m, row.key)
          const cellKey = `${channel}-${m}-${row.key}`
          const isSaving = savingCell === cellKey

          if (canEdit) {
            return (
              <td key={col.key} className="px-1 py-0 text-center">
                <SFEditableCell value={val} format={row.format} isSaving={isSaving}
                  onSave={v => saveCell(channel, m, row.field!, v)} />
              </td>
            )
          }

          const color = isProfit
            ? (val === null ? '#6b7c6f' : val >= 0 ? '#4ade80' : '#ef4444')
            : (val === null || val === 0 ? '#6b7c6f' : '#c9a84c')

          return (
            <td key={col.key} className="px-1 py-0 text-center">
              <span className="tabular-nums px-2 py-2 block" style={{ fontSize: row.highlight ? 13 : 12, color, fontWeight: row.highlight ? 700 : 600 }}>
                {fmtVal(val, row.format)}
              </span>
            </td>
          )
        }

        const qVal = getQuarterValue(col.months)
        const color = isProfit
          ? (qVal === null ? '#6b7c6f' : qVal >= 0 ? '#4ade80' : '#ef4444')
          : (qVal === null || qVal === 0 ? '#6b7c6f' : col.color || '#c9a84c')

        return (
          <td key={col.key} className="px-1 py-0 text-center">
            <span className="tabular-nums px-2 py-2 block font-semibold" style={{ fontSize: 13, color }}>
              {fmtVal(qVal, row.format)}
            </span>
          </td>
        )
      })}
      <td className="px-3 py-2 text-center border-l border-border">
        <span className="tabular-nums font-bold" style={{
          fontSize: 14,
          color: isProfit
            ? (annual === null ? '#6b7c6f' : annual >= 0 ? '#4ade80' : '#ef4444')
            : '#c9a84c',
        }}>
          {fmtVal(annual, row.format)}
        </span>
      </td>
    </tr>

    {/* SF Realizado sub-row — editable */}
    {showReal && (
      <tr className="border-t border-border/20" style={{ background: lucroRealBg ?? 'rgba(201,151,26,0.02)' }}>
        <td className="sticky left-0 z-10 px-4 py-0 border-r border-border" style={{ background: '#0b1a0f', borderLeft: row.highlight ? '3px solid rgba(201,168,76,0.3)' : undefined }}>
          <span className="italic" style={{ fontSize: 10, color: '#c9a84c' }}>Real</span>
        </td>
        {columns.map(col => {
          if (col.months.length === 1) {
            const m = col.months[0]
            const realVal = getRealVal(m)
            return (
              <td key={col.key} className="px-1 py-0 text-center">
                <SFEditableCell value={realVal || null} format={row.format} isSaving={false}
                  onSave={v => saveCellRealizado?.(channel, m, row.key, v)} isRealizado />
              </td>
            )
          }
          const realVal = getRealAgg(col.months)
          return (
            <td key={col.key} className="px-1 py-0 text-center">
              <span className="tabular-nums px-2 py-1 block" style={{ fontSize: 11, color: realVal === 0 ? '#4a5a4f' : 'rgba(255,255,255,0.55)' }}>
                {realVal === 0 ? '\u2014' : fmtVal(Math.round(realVal * 100) / 100, row.format)}
              </span>
            </td>
          )
        })}
        <td className="px-3 py-1 text-center border-l border-border">
          <span className="tabular-nums" style={{ fontSize: 11, color: annualReal === 0 ? '#4a5a4f' : row.key === 'lucro_apos_aquisicao' ? (annualReal > 0 ? '#4ade80' : '#ef4444') : 'rgba(255,255,255,0.55)' }}>
            {annualReal === 0 ? '\u2014' : fmtVal(Math.round(annualReal * 100) / 100, row.format)}
          </span>
        </td>
      </tr>
    )}

    {/* SF Variance sub-row */}
    {showReal && (
      <tr className="border-t border-border/10" style={{ background: 'rgba(201,151,26,0.02)' }}>
        <td className="sticky left-0 z-10 px-4 py-0 border-r border-border" style={{ background: '#0b1a0f' }}>
          <span className="text-text-muted" style={{ fontSize: 9 }}>&Delta;</span>
        </td>
        {columns.map(col => {
          const prevVal = col.months.length === 1 ? (getDisplayValue(channel, col.months[0], row.key) ?? 0) : (getQuarterValue(col.months) ?? 0)
          const realVal = col.months.length === 1 ? getRealVal(col.months[0]) : getRealAgg(col.months)
          return (
            <td key={col.key} className="px-1 py-0 text-center">
              <VarianceBadge previsto={prevVal} realizado={realVal} type={realType} invertColor={realInvert} />
            </td>
          )
        })}
        <td className="px-3 py-0 text-center border-l border-border">
          <VarianceBadge previsto={annual ?? 0} realizado={annualReal} type={realType} invertColor={realInvert} />
        </td>
      </tr>
    )}
    </>
  )
}

// ============================================================
// Sales Forecast Editable Cell
// ============================================================

export function SFEditableCell({ value, format, isSaving, onSave, isRealizado }: {
  value: number | null; format: string; isSaving: boolean
  onSave: (v: number | null) => void; isRealizado?: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const isCurrency = format === 'currency'
  const isPct = format === 'percent'

  function fmtDisplay(v: number | null): string {
    if (v === null) return '-'
    if (isCurrency) return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 0 })
    if (isPct) return `${v.toFixed(1).replace('.', ',')}%`
    if (format === 'number') return v.toLocaleString('pt-BR')
    return String(v)
  }

  function startEdit() {
    setInputValue(value != null ? String(value).replace('.', ',') : '')
    setEditing(true)
  }

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  function commit() {
    setEditing(false)
    const trimmed = inputValue.trim()
    const num = trimmed === '' ? null : parseFloat(trimmed.replace(',', '.'))
    if (num !== null && isNaN(num)) return
    onSave(num)
  }

  if (editing) {
    return (
      <div className="relative flex items-center">
        {isCurrency && <span className="absolute left-1.5 text-brand-gold/60" style={{ fontSize: 10 }}>R$</span>}
        <input ref={inputRef} type="text" value={inputValue}
          onChange={e => {
            const v = e.target.value.replace(/[^0-9,.\-]/g, '')
            setInputValue(v)
          }}
          onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') setEditing(false) }}
          className="w-full border rounded py-1.5 text-center outline-none tabular-nums"
          style={{
            fontSize: 12,
            background: 'rgba(201,168,76,0.08)',
            borderColor: 'rgba(201,168,76,0.4)',
            color: '#e8e0d0',
            paddingLeft: isCurrency ? 24 : 8,
            paddingRight: isPct ? 20 : 8,
          }} />
        {isPct && <span className="absolute right-1.5 text-brand-gold/60" style={{ fontSize: 10 }}>%</span>}
      </div>
    )
  }

  return (
    <button onClick={startEdit}
      className="w-full tabular-nums px-2 py-2 rounded hover:bg-bg-hover transition-colors cursor-text text-center block relative"
      style={{ fontSize: isRealizado ? 11 : 12, color: isRealizado ? (value ? 'rgba(255,255,255,0.55)' : '#4a5a4f') : undefined }}>
      {fmtDisplay(value)}
      {isSaving && <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-brand-gold animate-pulse" />}
    </button>
  )
}

// ============================================================
// Min Investment Section (inside INVESTIMENTOS) — per-month
// ============================================================

