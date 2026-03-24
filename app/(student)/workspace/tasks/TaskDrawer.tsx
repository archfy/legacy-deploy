'use client'

import { useState, useEffect, useCallback, useTransition, useEffectEvent } from 'react'
import {
  updateTask, addChecklistItem, toggleChecklistItem,
  deleteChecklistItem, getChecklistItems, addTaskComment, getTaskComments,
} from '@/app/actions/tasks'
import type { TaskPriority, TaskStatus } from '@/lib/types/database'
import type { TaskRow, MemberOption, ChecklistItem, CommentRow } from './task-flow-types'

export interface TaskDrawerProps {
  task: TaskRow
  workspaceId: string
  members: MemberOption[]
  isAdmin?: boolean
  onClose: () => void
  onArchive: (taskId: string) => void
  onMessage: (msg: { type: 'success' | 'error'; text: string } | null) => void
}

export default function TaskDrawer({
  task,
  workspaceId,
  members,
  isAdmin,
  onClose,
  onArchive,
  onMessage,
}: TaskDrawerProps) {
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description ?? '')
  const [responsible, setResponsible] = useState(task.responsible ?? '')
  const [dueDate, setDueDate] = useState(task.due_date ?? '')
  const [priority, setPriority] = useState(task.priority)
  const [status, setStatus] = useState(task.status)
  const [isPending, startTransition] = useTransition()

  // Checklist state
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([])
  const [newChecklistTitle, setNewChecklistTitle] = useState('')
  const [loadingChecklist, setLoadingChecklist] = useState(true)

  // Comments state
  const [comments, setComments] = useState<CommentRow[]>([])
  const [newComment, setNewComment] = useState('')
  const [loadingComments, setLoadingComments] = useState(true)

  const loadChecklist = useCallback(async () => {
    setLoadingChecklist(true)
    const items = await getChecklistItems(task.id, workspaceId)
    setChecklistItems(items as ChecklistItem[])
    setLoadingChecklist(false)
  }, [task.id, workspaceId])

  const loadComments = useCallback(async () => {
    setLoadingComments(true)
    const data = await getTaskComments(task.id, workspaceId)
    setComments(data as CommentRow[])
    setLoadingComments(false)
  }, [task.id, workspaceId])

  const runModalLoads = useEffectEvent(() => {
    void loadChecklist()
    void loadComments()
  })

  useEffect(() => {
    runModalLoads()
  }, [])

  function handleSave() {
    startTransition(async () => {
      const result = await updateTask(task.id, workspaceId, {
        title,
        description: description || null,
        responsible: responsible || null,
        due_date: dueDate || null,
        priority: priority as TaskPriority,
        status: status as TaskStatus,
      })
      if ('error' in result && result.error) {
        onMessage({ type: 'error', text: result.error })
      } else {
        onMessage(null)
        onClose()
      }
    })
  }

  function handleAddChecklistItem() {
    if (!newChecklistTitle.trim()) return
    startTransition(async () => {
      const result = await addChecklistItem(task.id, workspaceId, newChecklistTitle)
      if ('error' in result && result.error) {
        onMessage({ type: 'error', text: result.error })
      } else {
        setNewChecklistTitle('')
        await loadChecklist()
      }
    })
  }

  function handleToggleChecklistItem(itemId: string, isDone: boolean) {
    setChecklistItems((prev) => prev.map((it) => it.id === itemId ? { ...it, is_done: isDone } : it))
    startTransition(async () => {
      const result = await toggleChecklistItem(itemId, workspaceId, isDone)
      if ('error' in result && result.error) {
        onMessage({ type: 'error', text: result.error })
        await loadChecklist()
      }
    })
  }

  function handleDeleteChecklistItem(itemId: string) {
    setChecklistItems((prev) => prev.filter((it) => it.id !== itemId))
    startTransition(async () => {
      const result = await deleteChecklistItem(itemId, workspaceId)
      if ('error' in result && result.error) {
        onMessage({ type: 'error', text: result.error })
        await loadChecklist()
      }
    })
  }

  function handleAddComment() {
    if (!newComment.trim()) return
    startTransition(async () => {
      const result = await addTaskComment(task.id, workspaceId, newComment)
      if ('error' in result && result.error) {
        onMessage({ type: 'error', text: result.error })
      } else {
        setNewComment('')
        await loadComments()
      }
    })
  }

  const checklistDone = checklistItems.filter((it) => it.is_done).length
  const checklistTotal = checklistItems.length
  const checklistPercent = checklistTotal > 0 ? Math.round((checklistDone / checklistTotal) * 100) : 0

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-50 bg-black/50" onClick={onClose} />

      {/* Drawer */}
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-bg-card border-l border-border overflow-y-auto">
        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-text-primary">Editar Tarefa</h2>
            <button onClick={onClose} className="text-text-muted hover:text-text-primary p-1">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs text-text-muted mb-1">Título</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-bg-base border border-border text-text-primary text-sm focus:outline-none focus:border-brand-gold/60" />
            </div>
            <div>
              <label className="block text-xs text-text-muted mb-1">Descrição</label>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="w-full px-3 py-2 rounded-lg bg-bg-base border border-border text-text-primary text-sm focus:outline-none focus:border-brand-gold/60 resize-y" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-text-muted mb-1">Responsável</label>
                {members.length > 0 ? (
                  <select value={responsible} onChange={(e) => setResponsible(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-bg-base border border-border text-text-primary text-sm focus:outline-none focus:border-brand-gold/60">
                    <option value="">Sem responsável</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.name}>{m.name}</option>
                    ))}
                  </select>
                ) : (
                  <input value={responsible} onChange={(e) => setResponsible(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-bg-base border border-border text-text-primary text-sm focus:outline-none focus:border-brand-gold/60" />
                )}
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Data de entrega</label>
                <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-bg-base border border-border text-text-primary text-sm focus:outline-none focus:border-brand-gold/60" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-text-muted mb-1">Prioridade</label>
                <select value={priority} onChange={(e) => setPriority(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-bg-base border border-border text-text-primary text-sm focus:outline-none focus:border-brand-gold/60">
                  <option value="baixa">Baixa</option>
                  <option value="media">Média</option>
                  <option value="alta">Alta</option>
                  <option value="urgente">Urgente</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Status</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-bg-base border border-border text-text-primary text-sm focus:outline-none focus:border-brand-gold/60">
                  <option value="pendente">Pendente</option>
                  <option value="em_andamento">Em andamento</option>
                  <option value="concluida">Concluída</option>
                </select>
              </div>
            </div>

            {/* Tags display */}
            {task.tags && task.tags.length > 0 && (
              <div>
                <label className="block text-xs text-text-muted mb-1">Tags</label>
                <div className="flex flex-wrap gap-1">
                  {task.tags.map((tag) => (
                    <span key={tag} className="text-xs px-2 py-0.5 rounded bg-brand-gold/15 text-brand-gold">{tag}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Attached file */}
            {task.file_url && task.file_name && (
              <div>
                <label className="block text-xs text-text-muted mb-1">Arquivo anexado</label>
                <a
                  href={task.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-400/10 border border-blue-400/20 text-blue-400 text-xs hover:bg-blue-400/20 transition-colors"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" /></svg>
                  {task.file_name}
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg>
                </a>
              </div>
            )}

            {/* Origin info + creator */}
            {isAdmin && task.sessions && (
              <div className="text-xs text-text-muted bg-bg-surface/50 rounded-lg p-3 border border-border">
                Origem: Sessão IA — {task.sessions.title}
                {task.creator && <span className="block mt-1">Criado por: {task.creator.name}</span>}
              </div>
            )}
            {isAdmin && !task.sessions && (
              <div className="text-xs text-text-muted bg-bg-surface/50 rounded-lg p-3 border border-border">
                Origem: Criada manualmente
                {task.creator && <span className="block mt-1">Criado por: {task.creator.name}</span>}
              </div>
            )}

            {/* ── Checklist ── */}
            <div className="border-t border-border pt-4">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-text-secondary">Checklist</label>
                {checklistTotal > 0 && (
                  <span className="text-[10px] text-text-muted">{checklistDone}/{checklistTotal}</span>
                )}
              </div>

              {checklistTotal > 0 && (
                <div className="w-full h-1.5 bg-bg-surface rounded-full mb-3 overflow-hidden">
                  <div className="h-full bg-green-400 rounded-full transition-all duration-300" style={{ width: `${checklistPercent}%` }} />
                </div>
              )}

              {loadingChecklist ? (
                <p className="text-xs text-text-muted">Carregando...</p>
              ) : (
                <div className="space-y-1">
                  {checklistItems.map((item) => (
                    <div key={item.id} className="flex items-center gap-2 group">
                      <button
                        onClick={() => handleToggleChecklistItem(item.id, !item.is_done)}
                        className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center transition-colors ${item.is_done ? 'bg-green-400/20 border-green-400 text-green-400' : 'border-border hover:border-brand-gold/50'}`}
                      >
                        {item.is_done && (
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </button>
                      <span className={`flex-1 text-xs ${item.is_done ? 'line-through text-text-muted' : 'text-text-primary'}`}>{item.title}</span>
                      <button
                        onClick={() => handleDeleteChecklistItem(item.id)}
                        className="opacity-0 group-hover:opacity-100 text-text-muted hover:text-red-400 transition-all p-0.5"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2 mt-2">
                <input
                  value={newChecklistTitle}
                  onChange={(e) => setNewChecklistTitle(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddChecklistItem() } }}
                  placeholder="Novo item..."
                  className="flex-1 px-2 py-1.5 text-xs rounded-lg bg-bg-base border border-border text-text-primary focus:outline-none focus:border-brand-gold/60 placeholder:text-text-muted"
                />
                <button onClick={handleAddChecklistItem} disabled={isPending || !newChecklistTitle.trim()} className="px-2.5 py-1.5 text-xs rounded-lg bg-brand-gold/15 text-brand-gold hover:bg-brand-gold/25 transition-colors disabled:opacity-40">
                  +
                </button>
              </div>
            </div>

            {/* ── Comments ── */}
            <div className="border-t border-border pt-4">
              <label className="text-xs font-semibold text-text-secondary block mb-2">Comentários</label>

              {loadingComments ? (
                <p className="text-xs text-text-muted">Carregando...</p>
              ) : comments.length === 0 ? (
                <p className="text-xs text-text-muted mb-2">Nenhum comentário ainda.</p>
              ) : (
                <div className="space-y-3 mb-3 max-h-48 overflow-y-auto">
                  {comments.map((c) => (
                    <div key={c.id} className="flex gap-2">
                      <div className="w-6 h-6 rounded-full bg-brand-gold/20 text-brand-gold text-[10px] flex items-center justify-center font-semibold shrink-0 mt-0.5">
                        {(c.profiles?.name ?? '?')[0].toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-text-primary">{c.profiles?.name ?? 'Usuário'}</span>
                          <span className="text-[10px] text-text-muted">{new Date(c.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <p className="text-xs text-text-secondary mt-0.5 break-words">{c.body}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddComment() } }}
                  placeholder="Escreva um comentário..."
                  className="flex-1 px-2 py-1.5 text-xs rounded-lg bg-bg-base border border-border text-text-primary focus:outline-none focus:border-brand-gold/60 placeholder:text-text-muted"
                />
                <button onClick={handleAddComment} disabled={isPending || !newComment.trim()} className="px-3 py-1.5 text-xs rounded-lg bg-brand-gold text-bg-base hover:bg-brand-gold-light transition-colors disabled:opacity-40">
                  Enviar
                </button>
              </div>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button onClick={handleSave} disabled={isPending} className="flex-1 px-4 py-2 rounded-lg bg-brand-gold text-bg-base text-sm font-medium hover:bg-brand-gold-light transition-colors disabled:opacity-60">
              {isPending ? 'Salvando...' : 'Salvar'}
            </button>
            <button onClick={() => onArchive(task.id)} disabled={isPending} className="px-4 py-2 rounded-lg border border-error/30 text-error text-sm hover:bg-error/10 transition-colors disabled:opacity-60">
              Arquivar
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

