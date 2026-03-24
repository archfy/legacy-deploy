"use client"

import { useState } from 'react'

type Brief = {
  id?: string
  name: string
  objective: string
  target_audience: string
  platforms: string[]
  categories: string[]
  tone: string
  budget_range: string
  must_have: string
  nice_to_have: string
  status: string
}

type Props = {
  initial?: Partial<Brief>
  onSave: (brief: Brief) => void
  onCancel: () => void
  saving?: boolean
}

const PLATFORM_OPTIONS = ['instagram', 'tiktok', 'youtube', 'twitter']

export default function BriefForm({ initial, onSave, onCancel, saving }: Props) {
  const [form, setForm] = useState<Brief>({
    name: initial?.name ?? '',
    objective: initial?.objective ?? '',
    target_audience: initial?.target_audience ?? '',
    platforms: initial?.platforms ?? [],
    categories: initial?.categories ?? [],
    tone: initial?.tone ?? '',
    budget_range: initial?.budget_range ?? '',
    must_have: initial?.must_have ?? '',
    nice_to_have: initial?.nice_to_have ?? '',
    status: initial?.status ?? 'draft',
    id: initial?.id,
  })

  const [catInput, setCatInput] = useState('')

  const set = (field: keyof Brief, value: unknown) => setForm(prev => ({ ...prev, [field]: value }))

  const togglePlatform = (p: string) => {
    const current = form.platforms
    set('platforms', current.includes(p) ? current.filter(x => x !== p) : [...current, p])
  }

  const addCategory = () => {
    const trimmed = catInput.trim()
    if (trimmed && !form.categories.includes(trimmed)) {
      set('categories', [...form.categories, trimmed])
    }
    setCatInput('')
  }

  const removeCategory = (cat: string) => {
    set('categories', form.categories.filter(c => c !== cat))
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-4">
      <h3 className="text-base font-semibold text-gray-900">
        {initial?.id ? 'Editar Brief' : 'Novo Brief de Campanha'}
      </h3>

      {/* Name */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Nome da campanha *</label>
        <input
          type="text"
          value={form.name}
          onChange={e => set('name', e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Ex: Lançamento Verão 2026"
        />
      </div>

      {/* Objective */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Objetivo</label>
        <textarea
          value={form.objective}
          onChange={e => set('objective', e.target.value)}
          rows={2}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="O que a campanha precisa alcançar?"
        />
      </div>

      {/* Target audience */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Público-alvo</label>
        <input
          type="text"
          value={form.target_audience}
          onChange={e => set('target_audience', e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Ex: Mulheres 25-35 fitness"
        />
      </div>

      {/* Platforms */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Plataformas</label>
        <div className="flex gap-2">
          {PLATFORM_OPTIONS.map(p => (
            <button
              key={p}
              type="button"
              onClick={() => togglePlatform(p)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                form.platforms.includes(p)
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Categories */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Categorias</label>
        <div className="flex gap-2 mb-1.5 flex-wrap">
          {form.categories.map(cat => (
            <span key={cat} className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-700 text-xs rounded-full">
              {cat}
              <button type="button" onClick={() => removeCategory(cat)} className="text-blue-400 hover:text-blue-600">&times;</button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={catInput}
            onChange={e => setCatInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addCategory())}
            className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Adicionar categoria"
          />
          <button type="button" onClick={addCategory} className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg">+</button>
        </div>
      </div>

      {/* Tone */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Tom</label>
        <input
          type="text"
          value={form.tone}
          onChange={e => set('tone', e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Ex: Descontraído e autêntico"
        />
      </div>

      {/* Budget range */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Faixa de investimento</label>
        <input
          type="text"
          value={form.budget_range}
          onChange={e => set('budget_range', e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Ex: R$5.000 - R$15.000"
        />
      </div>

      {/* Must have / Nice to have */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Must-have</label>
          <textarea
            value={form.must_have}
            onChange={e => set('must_have', e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Requisitos obrigatórios"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Nice-to-have</label>
          <textarea
            value={form.nice_to_have}
            onChange={e => set('nice_to_have', e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Desejáveis"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800">
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => onSave(form)}
          disabled={!form.name.trim() || saving}
          className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? 'Salvando...' : initial?.id ? 'Salvar' : 'Criar Brief'}
        </button>
      </div>
    </div>
  )
}
