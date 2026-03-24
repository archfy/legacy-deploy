// ═══════════════════════════════════════════════════════════════════════
// lib/pipeline/card-types.ts — Card type definitions and icons
// ═══════════════════════════════════════════════════════════════════════

import { CARD_TYPES, type CardType } from './contracts'

export type CardTypeInfo = { key: CardType; label: string; icon: string; description: string }

export const CARD_TYPE_DEFS: CardTypeInfo[] = [
  { key: 'creator', label: 'Creator', icon: '👤', description: 'Perfil de creator' },
  { key: 'mention', label: 'Menção', icon: '💬', description: 'Menção social detectada' },
  { key: 'post', label: 'Post', icon: '📸', description: 'Post de conteúdo' },
  { key: 'ad', label: 'Anúncio', icon: '📢', description: 'Anúncio monitorado' },
  { key: 'campaign', label: 'Campanha', icon: '🎯', description: 'Campanha de creators' },
  { key: 'alert', label: 'Alerta', icon: '⚠️', description: 'Alerta social' },
]

export function getCardTypeInfo(type: CardType): CardTypeInfo {
  return CARD_TYPE_DEFS.find(t => t.key === type) ?? CARD_TYPE_DEFS[0]
}

export { CARD_TYPES }
