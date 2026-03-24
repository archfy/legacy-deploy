'use client'

import { useState, useEffect, useTransition, useMemo } from 'react'
import {
  DndContext, closestCorners,
  type DragEndEvent, type DragStartEvent, DragOverlay,
  PointerSensor, useSensor, useSensors, useDroppable,
} from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { updateTask, archiveTask } from '@/app/actions/tasks'
import type { TaskStatus } from '@/lib/types/database'
import type { TaskRow } from './task-flow-types'
import { PRIORITY_COLORS, PRIORITY_LABELS } from './task-flow-types'

const KANBAN_COLUMNS = [
  { id: 'pendente', title: 'Pendente', color: 'text-text-muted' },
  { id: 'em_andamento', title: 'Em Andamento', color: 'text-blue-400' },
  { id: 'concluida', title: 'Concluída', color: 'text-green-400' },
  { id: 'archived', title: 'Arquivada', color: 'text-text-muted/60' },
] as const

export interface TaskKanbanViewProps {
  tasks: TaskRow[]
  workspaceId: string
  onTaskClick: (task: TaskRow) => void
  onMessage: (msg: { type: 'success' | 'error'; text: string } | null) => void
}

export default function TaskKanbanView({
  tasks,
  workspaceId,
  onTaskClick,
  onMessage,
}: TaskKanbanViewProps) {
  const [, startTransition] = useTransition()
  const [localTasks, setLocalTasks] = useState(tasks)
  const [activeId, setActiveId] = useState<string | null>(null)

  useEffect(() => { setLocalTasks(tasks) }, [tasks])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  )

  const columns = useMemo(() => {
    const groups: Record<string, TaskRow[]> = {
      pendente: [],
      em_andamento: [],
      concluida: [],
      archived: [],
    }
    for (const task of localTasks) {
      if (task.is_archived) {
        groups.archived.push(task)
      } else if (groups[task.status]) {
        groups[task.status].push(task)
      } else {
        groups.pendente.push(task)
      }
    }
    return groups
  }, [localTasks])

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id))
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null)
    const { active, over } = event
    if (!over) return

    const taskId = String(active.id)
    const overId = String(over.id)

    let finalColumn = overId
    if (!KANBAN_COLUMNS.find(c => c.id === overId)) {
      const overTask = localTasks.find(t => t.id === overId)
      if (overTask) {
        finalColumn = overTask.is_archived ? 'archived' : overTask.status
      } else return
    }

    const task = localTasks.find(t => t.id === taskId)
    if (!task) return

    const currentColumn = task.is_archived ? 'archived' : task.status
    if (currentColumn === finalColumn) return

    setLocalTasks(prev => prev.map(t => {
      if (t.id !== taskId) return t
      if (finalColumn === 'archived') return { ...t, is_archived: true }
      return { ...t, status: finalColumn, is_archived: false }
    }))

    startTransition(async () => {
      let result
      if (finalColumn === 'archived') {
        result = await archiveTask(taskId, workspaceId)
      } else {
        result = await updateTask(taskId, workspaceId, {
          status: finalColumn as TaskStatus,
        })
      }
      if ('error' in result && result.error) {
        onMessage({ type: 'error', text: result.error })
        setLocalTasks(tasks)
      }
    })
  }

  const activeTask = activeId ? localTasks.find(t => t.id === activeId) : null

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {KANBAN_COLUMNS.map(col => (
          <KanbanColumn
            key={col.id}
            id={col.id}
            title={col.title}
            color={col.color}
            tasks={columns[col.id] ?? []}
            onTaskClick={onTaskClick}
          />
        ))}
      </div>
      <DragOverlay>
        {activeTask && <KanbanCardOverlay task={activeTask} />}
      </DragOverlay>
    </DndContext>
  )
}

function KanbanColumn({
  id, title, color, tasks, onTaskClick,
}: {
  id: string; title: string; color: string
  tasks: TaskRow[]; onTaskClick: (task: TaskRow) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id })

  return (
    <div
      ref={setNodeRef}
      className={`bg-bg-card border rounded-xl p-3 min-h-[200px] transition-colors ${
        isOver ? 'border-brand-gold/50 bg-brand-gold/5' : 'border-border'
      }`}
    >
      <div className="flex items-center justify-between mb-3 px-1">
        <h3 className={`text-xs font-semibold uppercase tracking-wider ${color}`}>
          {title}
        </h3>
        <span className="text-[10px] text-text-muted bg-bg-surface px-1.5 py-0.5 rounded">
          {tasks.length}
        </span>
      </div>
      <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2">
          {tasks.map(task => (
            <KanbanCard key={task.id} task={task} onClick={() => onTaskClick(task)} />
          ))}
        </div>
      </SortableContext>
    </div>
  )
}

function KanbanCard({
  task, onClick,
}: {
  task: TaskRow; onClick: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', status: task.status },
  })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }
  const todayStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
  const isOverdue = task.status !== 'concluida' && task.due_date && task.due_date < todayStr

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={`bg-bg-base border border-border rounded-lg p-3 cursor-grab active:cursor-grabbing transition-all ${
        isDragging ? 'opacity-30' : ''
      } hover:border-brand-gold/20 ${isOverdue ? 'border-l-2 border-l-red-400' : ''}`}
    >
      <p className="text-xs text-text-primary font-medium mb-1.5 line-clamp-2">{task.title}</p>
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${
          PRIORITY_COLORS[task.priority] ?? PRIORITY_COLORS.media
        }`}>
          {PRIORITY_LABELS[task.priority] ?? task.priority}
        </span>
        {task.responsible && (
          <span className="text-[9px] text-text-muted truncate max-w-[80px]">{task.responsible}</span>
        )}
        {task.due_date && (
          <span className={`text-[9px] ${isOverdue ? 'text-red-400 font-medium' : 'text-text-muted'}`}>
            {new Date(task.due_date + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
          </span>
        )}
      </div>
    </div>
  )
}

function KanbanCardOverlay({ task }: { task: TaskRow }) {
  const todayStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
  const isOverdue = task.status !== 'concluida' && task.due_date && task.due_date < todayStr

  return (
    <div className={`bg-bg-base border shadow-xl border-brand-gold/30 rounded-lg p-3 w-[250px] ${isOverdue ? 'border-l-2 border-l-red-400' : ''}`}>
      <p className="text-xs text-text-primary font-medium mb-1.5 line-clamp-2">{task.title}</p>
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${
          PRIORITY_COLORS[task.priority] ?? PRIORITY_COLORS.media
        }`}>
          {PRIORITY_LABELS[task.priority] ?? task.priority}
        </span>
        {task.responsible && (
          <span className="text-[9px] text-text-muted truncate max-w-[80px]">{task.responsible}</span>
        )}
        {task.due_date && (
          <span className={`text-[9px] ${isOverdue ? 'text-red-400 font-medium' : 'text-text-muted'}`}>
            {new Date(task.due_date + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
          </span>
        )}
      </div>
    </div>
  )
}
