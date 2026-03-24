'use client'

import { useState, useTransition } from 'react'
import { archiveTask, bulkUpdateTasks, completeTask } from '@/app/actions/tasks'
import type { TaskPriority, TaskStatus } from '@/lib/types/database'
import type { TaskRow, MemberOption, QuickFilter } from './task-flow-types'
import {
  PRIORITY_ORDER, PRIORITY_COLORS, PRIORITY_LABELS,
  STATUS_COLORS, STATUS_LABELS,
} from './task-flow-types'
import TaskNewForm from './TaskNewForm'
import TaskDrawer from './TaskDrawer'
import TaskKanbanView from './TaskKanbanView'

interface Props {
  workspaceId: string
  tasks: TaskRow[]
  members?: MemberOption[]
  isAdmin?: boolean
}

// ── Component ────────────────────────────────────────────────

export default function TaskFlowClient({ workspaceId, tasks, members = [], isAdmin }: Props) {
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all')
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all')
  const [showArchived, setShowArchived] = useState(false)
  const [drawerTask, setDrawerTask] = useState<TaskRow | null>(null)
  const [showNewTask, setShowNewTask] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // New states
  const [searchQuery, setSearchQuery] = useState('')
  const [quickFilter, setQuickFilter] = useState<QuickFilter>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkMode, setBulkMode] = useState(false)
  const [viewMode, setViewMode] = useState<'lista' | 'kanban'>('lista')

  const todayStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

  // Compute end of week (Sunday)
  const now = new Date()
  const endOfWeek = new Date(now)
  endOfWeek.setDate(now.getDate() + (7 - now.getDay()))
  const endOfWeekStr = endOfWeek.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

  const activeTasks = tasks.filter((t) => !t.is_archived)
  const archivedTasks = tasks.filter((t) => t.is_archived)

  // Counters
  const totalCount = activeTasks.length
  const pendingCount = activeTasks.filter((t) => t.status === 'pendente').length
  const inProgressCount = activeTasks.filter((t) => t.status === 'em_andamento').length
  const completedCount = activeTasks.filter((t) => t.status === 'concluida').length
  const overdueCount = activeTasks.filter((t) => t.status !== 'concluida' && t.due_date && t.due_date < todayStr).length
  const noResponsibleCount = activeTasks.filter((t) => !t.responsible).length

  const filtered = activeTasks
    .filter((t) => statusFilter === 'all' || t.status === statusFilter)
    .filter((t) => priorityFilter === 'all' || t.priority === priorityFilter)
    .filter((t) => !searchQuery || t.title.toLowerCase().includes(searchQuery.toLowerCase()))
    .filter((t) => {
      if (!quickFilter) return true
      if (quickFilter === 'hoje') return t.due_date === todayStr
      if (quickFilter === 'semana') return t.due_date && t.due_date >= todayStr && t.due_date <= endOfWeekStr
      if (quickFilter === 'atrasadas') return t.status !== 'concluida' && t.due_date && t.due_date < todayStr
      if (quickFilter === 'sem_responsavel') return !t.responsible
      return true
    })
    .sort((a, b) => {
      if (a.status === 'concluida' && b.status !== 'concluida') return 1
      if (b.status === 'concluida' && a.status !== 'concluida') return -1
      const pa = PRIORITY_ORDER[a.priority] ?? 99
      const pb = PRIORITY_ORDER[b.priority] ?? 99
      if (pa !== pb) return pa - pb
      if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date)
      if (a.due_date) return -1
      if (b.due_date) return 1
      return 0
    })

  function handleComplete(taskId: string) {
    setMessage(null)
    startTransition(async () => {
      const result = await completeTask(taskId, workspaceId)
      if ('error' in result && result.error) setMessage({ type: 'error', text: result.error })
    })
  }

  function handleArchive(taskId: string) {
    setMessage(null)
    startTransition(async () => {
      const result = await archiveTask(taskId, workspaceId)
      if ('error' in result && result.error) setMessage({ type: 'error', text: result.error })
      setDrawerTask(null)
    })
  }

  function toggleSelect(taskId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(taskId)) next.delete(taskId)
      else next.add(taskId)
      return next
    })
  }

  function handleBulkAction(action: 'concluir' | 'arquivar' | TaskPriority) {
    if (selectedIds.size === 0) return
    setMessage(null)
    const ids = Array.from(selectedIds)
    startTransition(async () => {
      let result
      if (action === 'concluir') {
        result = await bulkUpdateTasks(workspaceId, ids, { status: 'concluida' })
      } else if (action === 'arquivar') {
        result = await bulkUpdateTasks(workspaceId, ids, { is_archived: true })
      } else {
        result = await bulkUpdateTasks(workspaceId, ids, { priority: action })
      }
      if ('error' in result && result.error) setMessage({ type: 'error', text: result.error })
      setSelectedIds(new Set())
      setBulkMode(false)
    })
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-text-primary">
          {isAdmin ? 'Tarefas do Mentorado' : 'Minhas Tarefas'}
        </h1>
        <div className="flex items-center gap-2">
          <div className="flex bg-bg-surface rounded-lg p-0.5 border border-border">
            <button
              onClick={() => setViewMode('lista')}
              className={`px-3 py-1.5 text-xs rounded-md transition-colors ${
                viewMode === 'lista' ? 'bg-brand-gold text-bg-base font-medium' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              Lista
            </button>
            <button
              onClick={() => setViewMode('kanban')}
              className={`px-3 py-1.5 text-xs rounded-md transition-colors ${
                viewMode === 'kanban' ? 'bg-brand-gold text-bg-base font-medium' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              Kanban
            </button>
          </div>
          <button
            onClick={() => { setBulkMode(!bulkMode); setSelectedIds(new Set()) }}
            className={`px-3 py-2 rounded-lg text-sm transition-colors ${bulkMode ? 'bg-brand-gold/20 text-brand-gold border border-brand-gold/30' : 'text-text-muted hover:text-text-primary border border-border'}`}
          >
            {bulkMode ? 'Cancelar' : 'Selecionar'}
          </button>
          <button
            onClick={() => setShowNewTask(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-gold text-bg-base text-sm font-medium hover:bg-brand-gold-light transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Nova Tarefa
          </button>
        </div>
      </div>

      {/* Counters */}
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="px-2 py-1 rounded bg-bg-surface text-text-secondary">{totalCount} total</span>
        <span className="px-2 py-1 rounded bg-bg-surface text-text-muted">{pendingCount} pendentes</span>
        <span className="px-2 py-1 rounded bg-blue-400/15 text-blue-400">{inProgressCount} em andamento</span>
        <span className="px-2 py-1 rounded bg-green-400/15 text-green-400">{completedCount} concluídas</span>
        {overdueCount > 0 && <span className="px-2 py-1 rounded bg-red-400/15 text-red-400">{overdueCount} atrasadas</span>}
        {noResponsibleCount > 0 && <span className="px-2 py-1 rounded bg-orange-400/15 text-orange-400">{noResponsibleCount} sem responsável</span>}
      </div>

      {/* Search */}
      <div className="relative">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Buscar tarefa..."
          className="w-full pl-10 pr-3 py-2 rounded-lg bg-bg-card border border-border text-text-primary text-sm focus:outline-none focus:border-brand-gold/50 placeholder:text-text-muted"
        />
      </div>

      {/* Filters row: dropdowns + quick filter chips */}
      <div className="flex flex-wrap gap-2 items-center">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TaskStatus | 'all')}
          className="px-3 py-1.5 text-sm rounded-lg bg-bg-card border border-border text-text-primary focus:outline-none focus:border-brand-gold/50"
        >
          <option value="all">Todos os status</option>
          <option value="pendente">Pendente</option>
          <option value="em_andamento">Em andamento</option>
          <option value="concluida">Concluída</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | 'all')}
          className="px-3 py-1.5 text-sm rounded-lg bg-bg-card border border-border text-text-primary focus:outline-none focus:border-brand-gold/50"
        >
          <option value="all">Todas prioridades</option>
          <option value="urgente">Urgente</option>
          <option value="alta">Alta</option>
          <option value="media">Média</option>
          <option value="baixa">Baixa</option>
        </select>

        <div className="h-4 w-px bg-border mx-1" />

        {(['hoje', 'semana', 'atrasadas', 'sem_responsavel'] as const).map((qf) => {
          const labels: Record<string, string> = { hoje: 'Hoje', semana: 'Esta Semana', atrasadas: 'Atrasadas', sem_responsavel: 'Sem Responsável' }
          const active = quickFilter === qf
          return (
            <button
              key={qf}
              onClick={() => setQuickFilter(active ? null : qf)}
              className={`px-3 py-1 text-xs rounded-full transition-colors ${active ? 'bg-brand-gold/20 text-brand-gold border border-brand-gold/30' : 'bg-bg-surface text-text-muted hover:text-text-primary border border-transparent'}`}
            >
              {labels[qf]}
            </button>
          )
        })}
      </div>

      {message && (
        <div className={`text-sm px-3 py-2 rounded-lg ${message.type === 'success' ? 'bg-success/10 text-success' : 'bg-error/10 text-error'}`}>
          {message.text}
        </div>
      )}

      {/* New Task Form */}
      {showNewTask && (
        <TaskNewForm
          workspaceId={workspaceId}
          members={members}
          isAdmin={isAdmin}
          onClose={() => setShowNewTask(false)}
          onMessage={setMessage}
        />
      )}

      {/* Task List — Lista view */}
      {viewMode === 'lista' && (
        <>
          {filtered.length === 0 ? (
            <div className="bg-bg-card border border-border rounded-xl p-12 text-center">
              <p className="text-text-muted text-sm">Nenhuma tarefa encontrada.</p>
            </div>
          ) : (
            <div className="bg-bg-card border border-border rounded-xl overflow-hidden">
              <div className="divide-y divide-border">
                {filtered.map((task) => {
                  const isOverdue = task.status !== 'concluida' && task.due_date && task.due_date < todayStr
                  const isCompleted = task.status === 'concluida'
                  const isSelected = selectedIds.has(task.id)

                  return (
                    <div
                      key={task.id}
                      className={`flex items-center gap-3 px-4 py-3 hover:bg-bg-surface/30 transition-colors cursor-pointer ${isCompleted ? 'opacity-60' : ''} ${isOverdue ? 'bg-red-400/5' : ''} ${isSelected ? 'bg-brand-gold/5' : ''}`}
                      onClick={() => bulkMode ? toggleSelect(task.id) : setDrawerTask(task)}
                    >
                      {bulkMode ? (
                        <div
                          className={`w-5 h-5 rounded border-2 shrink-0 flex items-center justify-center transition-colors ${isSelected ? 'bg-brand-gold/20 border-brand-gold text-brand-gold' : 'border-border'}`}
                        >
                          {isSelected && (
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={(e) => { e.stopPropagation(); handleComplete(task.id) }}
                          disabled={isPending || isCompleted}
                          className={`w-5 h-5 rounded border-2 shrink-0 flex items-center justify-center transition-colors ${
                            isCompleted
                              ? 'bg-green-400/20 border-green-400 text-green-400'
                              : 'border-border hover:border-brand-gold/50'
                          }`}
                        >
                          {isCompleted && (
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                        </button>
                      )}

                      <div className="flex-1 min-w-0">
                        <p className={`text-sm text-text-primary ${isCompleted ? 'line-through' : ''}`}>{task.title}</p>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          {task.responsible && <span className="text-[10px] text-text-muted">{task.responsible}</span>}
                          {task.due_date && (
                            <span className={`text-[10px] ${isOverdue ? 'text-red-400 font-medium' : 'text-text-muted'}`}>
                              {new Date(task.due_date + 'T12:00:00').toLocaleDateString('pt-BR')}
                            </span>
                          )}
                          {isAdmin && task.sessions && (
                            <span className="text-[10px] text-purple-400">Sessão: {task.sessions.title}</span>
                          )}
                          {task.tags && task.tags.length > 0 && task.tags.map((tag) => (
                            <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-brand-gold/15 text-brand-gold">{tag}</span>
                          ))}
                          {task.file_name && (
                            <span className="text-[10px] text-blue-400 flex items-center gap-0.5">
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" /></svg>
                              {task.file_name}
                            </span>
                          )}
                        </div>
                      </div>

                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0 ${PRIORITY_COLORS[task.priority] ?? PRIORITY_COLORS.media}`}>
                        {PRIORITY_LABELS[task.priority] ?? task.priority}
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0 ${STATUS_COLORS[task.status] ?? STATUS_COLORS.pendente}`}>
                        {STATUS_LABELS[task.status] ?? task.status}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Bulk action bar */}
          {bulkMode && selectedIds.size > 0 && (
            <div className="sticky bottom-4 mx-auto w-fit flex items-center gap-3 px-5 py-3 rounded-xl bg-bg-card border border-brand-gold/30 shadow-lg z-40">
              <span className="text-sm text-text-secondary font-medium">{selectedIds.size} selecionada(s)</span>
              <div className="h-4 w-px bg-border" />
              <button onClick={() => handleBulkAction('concluir')} disabled={isPending} className="px-3 py-1.5 text-xs rounded-lg bg-green-400/15 text-green-400 hover:bg-green-400/25 transition-colors disabled:opacity-60">
                Concluir
              </button>
              <select
                onChange={(e) => { if (e.target.value) handleBulkAction(e.target.value as TaskPriority); e.target.value = '' }}
                className="px-3 py-1.5 text-xs rounded-lg bg-bg-surface border border-border text-text-primary"
                defaultValue=""
              >
                <option value="" disabled>Prioridade</option>
                <option value="urgente">Urgente</option>
                <option value="alta">Alta</option>
                <option value="media">Média</option>
                <option value="baixa">Baixa</option>
              </select>
              <button onClick={() => handleBulkAction('arquivar')} disabled={isPending} className="px-3 py-1.5 text-xs rounded-lg bg-red-400/15 text-red-400 hover:bg-red-400/25 transition-colors disabled:opacity-60">
                Arquivar
              </button>
            </div>
          )}

          {/* Archived section */}
          {archivedTasks.length > 0 && (
            <div>
              <button
                onClick={() => setShowArchived(!showArchived)}
                className="flex items-center gap-2 text-sm text-text-muted hover:text-text-primary transition-colors"
              >
                <svg
                  width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  className={`transition-transform ${showArchived ? 'rotate-90' : ''}`}
                >
                  <polyline points="9 18 15 12 9 6" />
                </svg>
                Arquivadas ({archivedTasks.length})
              </button>
              {showArchived && (
                <div className="mt-2 bg-bg-card border border-border rounded-xl overflow-hidden opacity-60">
                  <div className="divide-y divide-border">
                    {archivedTasks.map((task) => (
                      <div key={task.id} className="flex items-center gap-3 px-4 py-3">
                        <div className="w-5 h-5 rounded border-2 border-border shrink-0" />
                        <p className="text-sm text-text-muted line-through flex-1">{task.title}</p>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${PRIORITY_COLORS[task.priority] ?? ''}`}>
                          {PRIORITY_LABELS[task.priority] ?? task.priority}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Kanban view */}
      {viewMode === 'kanban' && (
        <TaskKanbanView
          tasks={tasks}
          workspaceId={workspaceId}
          onTaskClick={(task) => setDrawerTask(task)}
          onMessage={setMessage}
        />
      )}

      {/* Drawer */}
      {drawerTask && (
        <TaskDrawer
          task={drawerTask}
          workspaceId={workspaceId}
          members={members}
          isAdmin={isAdmin}
          onClose={() => setDrawerTask(null)}
          onArchive={handleArchive}
          onMessage={setMessage}
        />
      )}
    </div>
  )
}

