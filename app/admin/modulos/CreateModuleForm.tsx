'use client'

import { useState, useTransition } from 'react'
import { createModule } from '@/app/actions/admin'
import { useRouter } from 'next/navigation'
import {
  getAllowedCategories,
  isMinPlanSelectable,
  normalizeModuleWriteInput,
  type EditableCategory,
  type EditableContentType,
  type EditableMinPlan,
} from '@/lib/module-rules'

export default function CreateModuleForm() {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [contentType, setContentType] = useState<EditableContentType>('course')
  const [category, setCategory] = useState<EditableCategory>('mentoria')
  const [minPlan, setMinPlan] = useState<EditableMinPlan>('free')
  const router = useRouter()

  function applyModuleRules(next: {
    contentType?: EditableContentType
    category?: EditableCategory
    minPlan?: EditableMinPlan
  }) {
    const normalized = normalizeModuleWriteInput({
      contentType: next.contentType ?? contentType,
      category: next.category ?? category,
      minPlan: next.minPlan ?? minPlan,
    })

    setContentType(normalized.contentType)
    setCategory(normalized.category)
    setMinPlan(normalized.minPlan)
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const formData = new FormData(e.currentTarget)

    startTransition(async () => {
      const result = await createModule(formData)
      if (result.error) {
        setError(result.error)
      } else {
        ;(e.target as HTMLFormElement).reset()
        router.push(`/admin/modulos/${result.id}`)
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className="block text-sm font-medium text-text-secondary mb-1.5">Título *</label>
        <input
          name="title"
          required
          placeholder="Ex: Master Class — Posicionamento"
          className="w-full px-4 py-2.5 rounded-lg bg-bg-surface border border-border text-text-primary placeholder:text-text-muted focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors text-sm"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-text-secondary mb-1.5">Ordem</label>
        <input
          name="order_index"
          type="number"
          defaultValue={1}
          min={0}
          className="w-full px-4 py-2.5 rounded-lg bg-bg-surface border border-border text-text-primary focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors text-sm"
        />
      </div>

      {/* Tipo de conteúdo */}
      <div>
        <label className="block text-sm font-medium text-text-secondary mb-1.5">Tipo de conteúdo</label>
        <select
          name="content_type"
          value={contentType}
          onChange={(e) => applyModuleRules({ contentType: e.target.value as EditableContentType })}
          className="w-full px-4 py-2.5 rounded-lg bg-bg-surface border border-border text-text-primary focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors text-sm"
        >
          <option value="course">Aula (acesso por plano)</option>
          <option value="masterclass">Masterclass (liberação manual)</option>
        </select>
      </div>

      {/* Categoria Academy */}
      <div>
        <label className="block text-sm font-medium text-text-secondary mb-1.5">Categoria Academy</label>
        <select
          name="category"
          value={category}
          onChange={(e) => applyModuleRules({ category: e.target.value as EditableCategory })}
          className="w-full px-4 py-2.5 rounded-lg bg-bg-surface border border-border text-text-primary focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors text-sm"
        >
          {getAllowedCategories(contentType).map((option) => (
            <option key={option} value={option}>
              {option === 'mentoria'
                ? 'Aula de Mentoria'
                : option === 'masterclass'
                  ? 'Masterclass'
                  : 'Aula Gravada (pública)'}
            </option>
          ))}
        </select>
      </div>

      {/* min_plan: só aparece para course que não é aula pública */}
      {isMinPlanSelectable(contentType, category) ? (
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1.5">Plano mínimo</label>
          <select
            name="min_plan"
            value={minPlan}
            onChange={(e) => applyModuleRules({ minPlan: e.target.value as EditableMinPlan })}
            className="w-full px-4 py-2.5 rounded-lg bg-bg-surface border border-border text-text-primary focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors text-sm"
          >
            <option value="free">Todos</option>
            <option value="tracao">Ambos (Tração + Club)</option>
            <option value="club">Exclusivo Club</option>
          </select>
        </div>
      ) : (
        <div>
          <input type="hidden" name="min_plan" value="free" />
          <label className="block text-sm font-medium text-text-secondary mb-1.5">Plano mínimo</label>
          <div className="w-full px-4 py-2.5 rounded-lg bg-bg-surface border border-border text-text-muted text-sm">
            {contentType === 'masterclass'
              ? 'Masterclass ignora plano e depende de liberação manual.'
              : 'Aula pública é sempre liberada como free.'}
          </div>
        </div>
      )}

      <div className="sm:col-span-2">
        <label className="block text-sm font-medium text-text-secondary mb-1.5">Descrição</label>
        <textarea
          name="description"
          rows={2}
          placeholder="Descrição breve"
          className="w-full px-4 py-2.5 rounded-lg bg-bg-surface border border-border text-text-primary placeholder:text-text-muted focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors text-sm resize-none"
        />
      </div>

      <div className="sm:col-span-2 flex items-center justify-between">
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input type="hidden" name="is_published" value="false" />
          <input type="checkbox" name="is_published" value="true" className="w-4 h-4 accent-brand-gold" />
          <span className="text-sm text-text-secondary">Publicar imediatamente</span>
        </label>
        <div className="flex items-center gap-3">
          {error && <p className="text-error text-sm">{error}</p>}
          <button
            type="submit"
            disabled={isPending}
            className="px-5 py-2.5 rounded-lg bg-brand-gold hover:bg-brand-gold-light text-bg-base text-sm font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isPending ? 'Criando...' : 'Criar Módulo'}
          </button>
        </div>
      </div>
    </form>
  )
}
