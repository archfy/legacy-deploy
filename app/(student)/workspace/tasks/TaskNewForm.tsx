'use client'

import { useState, useTransition, useRef } from 'react'
import { createTask, createTaskAdmin, uploadTaskFile } from '@/app/actions/tasks'
import type { TaskPriority } from '@/lib/types/database'
import type { MemberOption } from './task-flow-types'


export interface TaskNewFormProps {
  workspaceId: string
  members: MemberOption[]
  isAdmin?: boolean
  onClose: () => void
  onMessage: (msg: { type: 'success' | 'error'; text: string } | null) => void
}

export default function TaskNewForm({
  workspaceId,
  members,
  isAdmin,
  onClose,
  onMessage,
}: TaskNewFormProps) {
  const [isPending, startTransition] = useTransition()
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const file = fileInputRef.current?.files?.[0]

    startTransition(async () => {
      let fileUrl: string | undefined
      let fileName: string | undefined

      // Upload file if selected
      if (file && file.size > 0) {
        setUploading(true)
        const uploadFd = new FormData()
        uploadFd.append('file', file)
        const uploadResult = await uploadTaskFile(workspaceId, uploadFd)
        setUploading(false)
        if ('error' in uploadResult && uploadResult.error) {
          onMessage({ type: 'error', text: uploadResult.error })
          return
        }
        if ('fileUrl' in uploadResult) {
          fileUrl = uploadResult.fileUrl
          fileName = uploadResult.fileName
        }
      }

      const result = isAdmin
        ? await createTaskAdmin(workspaceId, {
            title: fd.get('title') as string,
            description: (fd.get('description') as string) || undefined,
            responsible: (fd.get('responsible') as string) || undefined,
            due_date: (fd.get('due_date') as string) || undefined,
            priority: (fd.get('priority') as TaskPriority) || 'media',
          })
        : await createTask(workspaceId, {
            title: fd.get('title') as string,
            description: (fd.get('description') as string) || undefined,
            responsible: (fd.get('responsible') as string) || undefined,
            due_date: (fd.get('due_date') as string) || undefined,
            priority: (fd.get('priority') as TaskPriority) || 'media',
            file_url: fileUrl,
            file_name: fileName,
          })
      if ('error' in result && result.error) {
        onMessage({ type: 'error', text: result.error })
      } else {
        onMessage(null)
        onClose()
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="bg-bg-card border border-border rounded-xl p-5 space-y-3">
      <h3 className="text-sm font-semibold text-text-primary">Nova Tarefa</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs text-text-muted mb-1">Título *</label>
          <input name="title" required placeholder="O que precisa ser feito?" className="w-full px-3 py-2 rounded-lg bg-bg-base border border-border text-text-primary text-sm focus:outline-none focus:border-brand-gold/60 placeholder:text-text-muted" />
        </div>
        <div>
          <label className="block text-xs text-text-muted mb-1">Responsável</label>
          {members.length > 0 ? (
            <select name="responsible" defaultValue="" className="w-full px-3 py-2 rounded-lg bg-bg-base border border-border text-text-primary text-sm focus:outline-none focus:border-brand-gold/60">
              <option value="">Sem responsável</option>
              {members.map((m) => (
                <option key={m.id} value={m.name}>{m.name}</option>
              ))}
            </select>
          ) : (
            <input name="responsible" placeholder="Nome" className="w-full px-3 py-2 rounded-lg bg-bg-base border border-border text-text-primary text-sm focus:outline-none focus:border-brand-gold/60 placeholder:text-text-muted" />
          )}
        </div>
        <div>
          <label className="block text-xs text-text-muted mb-1">Data de entrega</label>
          <input name="due_date" type="date" className="w-full px-3 py-2 rounded-lg bg-bg-base border border-border text-text-primary text-sm focus:outline-none focus:border-brand-gold/60" />
        </div>
        <div>
          <label className="block text-xs text-text-muted mb-1">Prioridade</label>
          <select name="priority" defaultValue="media" className="w-full px-3 py-2 rounded-lg bg-bg-base border border-border text-text-primary text-sm focus:outline-none focus:border-brand-gold/60">
            <option value="baixa">Baixa</option>
            <option value="media">Média</option>
            <option value="alta">Alta</option>
            <option value="urgente">Urgente</option>
          </select>
        </div>
      </div>
      <div>
        <label className="block text-xs text-text-muted mb-1">Descrição</label>
        <textarea name="description" rows={2} placeholder="Detalhes opcionais..." className="w-full px-3 py-2 rounded-lg bg-bg-base border border-border text-text-primary text-sm focus:outline-none focus:border-brand-gold/60 placeholder:text-text-muted resize-y" />
      </div>
      <div>
        <label className="block text-xs text-text-muted mb-1">Anexar arquivo</label>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.zip,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx,.pptx,.csv,.txt"
          className="w-full text-sm text-text-muted file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-brand-gold/15 file:text-brand-gold file:text-sm file:font-medium cursor-pointer hover:file:bg-brand-gold/25 transition-all"
        />
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={isPending || uploading} className="px-4 py-2 rounded-lg bg-brand-gold text-bg-base text-sm font-medium hover:bg-brand-gold-light transition-colors disabled:opacity-60">
          {uploading ? 'Enviando arquivo...' : isPending ? 'Criando...' : 'Criar'}
        </button>
        <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-text-muted hover:text-text-primary text-sm transition-colors">
          Cancelar
        </button>
      </div>
    </form>
  )
}

