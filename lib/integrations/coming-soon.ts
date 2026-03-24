// ═══════════════════════════════════════════════════════════════════════
// lib/integrations/coming-soon.ts
// ═══════════════════════════════════════════════════════════════════════
// Placeholder providers that are NOT in the registry (not in Ω).
// They appear in the UI as "coming soon" but have no routes, no
// capabilities, no status, no lifecycle. Centralized here so the
// UI doesn't maintain its own list.
// ═══════════════════════════════════════════════════════════════════════

import type { ComingSoonProvider } from './types'

export const COMING_SOON_PROVIDERS: readonly ComingSoonProvider[] = [
  {
    id: 'shopee',
    display_name: 'Shopee',
    category: 'marketplace',
    ui: {
      color: '#EE4D2D',
      text_color: '#fff',
      icon: 'SP',
      description: 'Pedidos, receita, taxas de comissão e métricas de loja.',
    },
  },
  {
    id: 'magalu',
    display_name: 'Magalu',
    category: 'marketplace',
    ui: {
      color: '#0086FF',
      text_color: '#fff',
      icon: 'MG',
      description: 'Pedidos, faturamento e performance no marketplace.',
    },
  },
  {
    id: 'netshoes',
    display_name: 'Netshoes',
    category: 'marketplace',
    ui: {
      color: '#000000',
      text_color: '#fff',
      icon: 'NS',
      description: 'Pedidos, receita e métricas de operação esportiva.',
    },
  },
] as const

export function getComingSoonByCategory(category: string): readonly ComingSoonProvider[] {
  return COMING_SOON_PROVIDERS.filter((p) => p.category === category)
}
