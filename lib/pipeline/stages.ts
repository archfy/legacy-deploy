// ═══════════════════════════════════════════════════════════════════════
// lib/pipeline/stages.ts — Stage definitions
// ═══════════════════════════════════════════════════════════════════════

import { STAGES, type Stage } from './contracts'

export type StageInfo = { key: Stage; label: string; color: string; description: string }

export const STAGE_DEFS: StageInfo[] = [
  { key: 'inbox', label: 'Inbox', color: 'gray', description: 'Novos items aguardando triagem' },
  { key: 'triage', label: 'Triagem', color: 'blue', description: 'Em análise inicial' },
  { key: 'shortlisted', label: 'Shortlist', color: 'indigo', description: 'Selecionados para contato' },
  { key: 'contacted', label: 'Contatado', color: 'violet', description: 'Contato realizado' },
  { key: 'negotiating', label: 'Negociando', color: 'amber', description: 'Em negociação ativa' },
  { key: 'approved', label: 'Aprovado', color: 'emerald', description: 'Aprovado para ação' },
  { key: 'active', label: 'Ativo', color: 'green', description: 'Em execução' },
  { key: 'archived', label: 'Arquivado', color: 'slate', description: 'Finalizado ou descartado' },
]

export function getStageInfo(stage: Stage): StageInfo {
  return STAGE_DEFS.find(s => s.key === stage) ?? STAGE_DEFS[0]
}

export function getStageIndex(stage: Stage): number {
  return STAGES.indexOf(stage)
}
