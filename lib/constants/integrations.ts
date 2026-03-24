// ═══════════════════════════════════════════════════════════════════════
// lib/constants/integrations.ts
// ═══════════════════════════════════════════════════════════════════════
// Adapter de compatibilidade. Tudo deriva do registry central.
// Código legado que importa daqui continua funcionando.
// ═══════════════════════════════════════════════════════════════════════

import type { ProviderId } from '@/lib/integrations/types'
import {
  getAllProviders,
  PROVIDER_LABELS,
  PROVIDER_COLORS,
} from '@/lib/integrations/provider-registry'

export type IntegrationPlatform = ProviderId

export type PlatformField = {
  key: string
  label: string
  type: 'text' | 'password'
  placeholder: string
}

export type PlatformConfig = {
  id: IntegrationPlatform
  name: string
  description: string
  color: string
  fields: PlatformField[]
  instructions: string
}

// Campos de configuração manual — legado, só provedores com fluxo de form
const LEGACY_FIELDS: Partial<Record<IntegrationPlatform, { fields: PlatformField[]; instructions: string }>> = {
  meta_ads: {
    fields: [
      { key: 'access_token', label: 'Access Token', type: 'password', placeholder: 'EAAxxxxxxx...' },
      { key: 'account_id', label: 'Ad Account ID', type: 'text', placeholder: 'act_123456789' },
    ],
    instructions: 'Acesse o Facebook Business Manager > Configurações > Gerar Token de Acesso.',
  },
  google_ads: {
    fields: [
      { key: 'access_token', label: 'Refresh Token (OAuth2)', type: 'password', placeholder: '1//0xxxxxxx...' },
      { key: 'account_id', label: 'Customer ID', type: 'text', placeholder: '123-456-7890' },
      { key: 'developer_token', label: 'Developer Token', type: 'password', placeholder: 'xxxxxxxx' },
    ],
    instructions: 'Necessita OAuth2 refresh token + Developer Token da Google Ads API.',
  },
  ga4: {
    fields: [
      { key: 'access_token', label: 'Service Account JSON (base64)', type: 'password', placeholder: 'eyJxxxxxxxxx...' },
      { key: 'account_id', label: 'Property ID', type: 'text', placeholder: '123456789' },
    ],
    instructions: 'Crie uma Service Account no Google Cloud Console com acesso ao GA4.',
  },
  shopify: {
    fields: [
      { key: 'access_token', label: 'Admin API Access Token', type: 'password', placeholder: 'shpat_xxxxxxx...' },
      { key: 'account_id', label: 'Domínio da Loja', type: 'text', placeholder: 'minhaloja.myshopify.com' },
    ],
    instructions: 'Crie um app privado em Configurações > Apps > Desenvolver apps.',
  },
}

export const PLATFORMS: PlatformConfig[] = getAllProviders().map((entry) => {
  const legacy = LEGACY_FIELDS[entry.provider_id]
  return {
    id: entry.provider_id,
    name: entry.display_name,
    description: entry.ui.description,
    color: entry.ui.color,
    fields: legacy?.fields ?? [],
    instructions: legacy?.instructions ?? '',
  }
})

export const PLATFORM_MAP = Object.fromEntries(
  PLATFORMS.map((p) => [p.id, p]),
) as Record<IntegrationPlatform, PlatformConfig>

// Re-exports diretos do registry
export { PROVIDER_LABELS as PLATFORM_LABELS, PROVIDER_COLORS as PLATFORM_COLORS }
export { PROVIDER_IDS } from '@/lib/integrations/types'
