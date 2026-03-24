// ═══════════════════════════════════════════════════════════════════════
// app/(student)/workspace/tasks/task-flow-types.ts
// Shared types and config for TaskFlowClient and sub-components.
// ═══════════════════════════════════════════════════════════════════════

export interface TaskRow {
  id: string
  title: string
  description: string | null
  responsible: string | null
  due_date: string | null
  priority: string
  status: string
  is_archived: boolean
  session_id: string | null
  completed_at: string | null
  created_by: string | null
  start_date: string | null
  tags: string[] | null
  order_index: number
  file_url: string | null
  file_name: string | null
  created_at: string
  sessions: { title: string } | null
  creator: { id: string; name: string } | null
}

export interface MemberOption {
  id: string
  name: string
  email: string
}

export interface ChecklistItem {
  id: string
  task_id: string
  title: string
  is_done: boolean
  order_index: number
  created_at: string
}

export interface CommentRow {
  id: string
  task_id: string
  user_id: string
  body: string
  created_at: string
  profiles: { id: string; name: string } | null
}

export const PRIORITY_ORDER: Record<string, number> = { urgente: 0, alta: 1, media: 2, baixa: 3 }
export const PRIORITY_COLORS: Record<string, string> = {
  baixa: 'text-blue-400 bg-blue-400/15',
  media: 'text-yellow-400 bg-yellow-400/15',
  alta: 'text-orange-400 bg-orange-400/15',
  urgente: 'text-red-400 bg-red-400/15',
}
export const PRIORITY_LABELS: Record<string, string> = { baixa: 'Baixa', media: 'Média', alta: 'Alta', urgente: 'Urgente' }
export const STATUS_COLORS: Record<string, string> = {
  pendente: 'text-text-muted bg-bg-surface',
  em_andamento: 'text-blue-400 bg-blue-400/15',
  concluida: 'text-green-400 bg-green-400/15',
}
export const STATUS_LABELS: Record<string, string> = { pendente: 'Pendente', em_andamento: 'Em andamento', concluida: 'Concluída' }

export type QuickFilter = 'hoje' | 'semana' | 'atrasadas' | 'sem_responsavel' | null
