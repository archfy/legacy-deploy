// ═══════════════════════════════════════════════════════════════════════
// lib/creators/capabilities.ts
// Formal capability matrix — platforms × creator subdomains.
// Parity with lib/social-listening/capabilities.ts (Block 5 pattern).
//
// Platforms with full Social Listening bridge: instagram, tiktok.
// Platforms as future contracts: youtube, twitter.
// ═══════════════════════════════════════════════════════════════════════

export const CREATOR_SUBDOMAINS = [
  'profile_sync',
  'health_score',
  'media_kit',
  'sentiment_enrichment',
  'campaign_matching',
  'mention_tracking',
  'comment_tracking',
  'alert_tracking',
] as const

export type CreatorSubdomain = (typeof CREATOR_SUBDOMAINS)[number]

export type PlatformMaturity = 'live' | 'future_contract' | 'stub'

export type CreatorPlatformCapability = {
  maturity: PlatformMaturity
  capabilities: Record<CreatorSubdomain, boolean>
  notes: string
}

export type CreatorCapabilityMatrix = Record<string, CreatorPlatformCapability>

/**
 * Live platforms: have Social Listening providers (Onda 1+2) that feed
 * real mention/comment/alert data into Creator Intelligence signals.
 *
 * Future contract platforms: accepted in profile creation and media kit
 * but do NOT have Social Listening bridge. Health score and matching
 * will use baseline/fallback values for these platforms.
 */
export const CREATOR_CAPABILITY_MATRIX: CreatorCapabilityMatrix = {
  instagram: {
    maturity: 'live',
    capabilities: {
      profile_sync: true,
      health_score: true,
      media_kit: true,
      sentiment_enrichment: true,
      campaign_matching: true,
      mention_tracking: true,
      comment_tracking: true,
      alert_tracking: true,
    },
    notes: 'Full Social Listening bridge via Instagram Graph API provider.',
  },
  tiktok: {
    maturity: 'live',
    capabilities: {
      profile_sync: true,
      health_score: true,
      media_kit: true,
      sentiment_enrichment: true,
      campaign_matching: true,
      mention_tracking: true,
      comment_tracking: false, // TikTok comment API limited
      alert_tracking: true,
    },
    notes: 'Social Listening bridge via TikTok provider. Comments limited by API.',
  },
  youtube: {
    maturity: 'future_contract',
    capabilities: {
      profile_sync: true,  // manual entry accepted
      health_score: false,  // no Social Listening bridge yet
      media_kit: true,     // manual data accepted
      sentiment_enrichment: false,
      campaign_matching: true,  // uses manual/baseline data
      mention_tracking: false,
      comment_tracking: false,
      alert_tracking: false,
    },
    notes: 'Future contract. Profile and media kit accept manual data. Health score uses baseline (50). Matching uses manual categories and audience fit only. No Social Listening bridge — requires YouTube Data API provider in a future wave.',
  },
  twitter: {
    maturity: 'future_contract',
    capabilities: {
      profile_sync: true,
      health_score: false,
      media_kit: true,
      sentiment_enrichment: false,
      campaign_matching: true,
      mention_tracking: false,
      comment_tracking: false,
      alert_tracking: false,
    },
    notes: 'Future contract. Same constraints as YouTube. Requires Twitter/X API provider.',
  },
}

// ── Query helpers ────────────────────────────────────────────────────

export const LIVE_PLATFORMS = Object.entries(CREATOR_CAPABILITY_MATRIX)
  .filter(([, v]) => v.maturity === 'live')
  .map(([k]) => k)

export const FUTURE_PLATFORMS = Object.entries(CREATOR_CAPABILITY_MATRIX)
  .filter(([, v]) => v.maturity === 'future_contract')
  .map(([k]) => k)

export const ALL_PLATFORMS = Object.keys(CREATOR_CAPABILITY_MATRIX)

export function hasCreatorCapability(platform: string, subdomain: CreatorSubdomain): boolean {
  return CREATOR_CAPABILITY_MATRIX[platform]?.capabilities[subdomain] ?? false
}

export function getPlatformMaturity(platform: string): PlatformMaturity {
  return CREATOR_CAPABILITY_MATRIX[platform]?.maturity ?? 'stub'
}

export function getPlatformsWithCapability(subdomain: CreatorSubdomain): string[] {
  return Object.entries(CREATOR_CAPABILITY_MATRIX)
    .filter(([, v]) => v.capabilities[subdomain])
    .map(([k]) => k)
}

export function isLivePlatform(platform: string): boolean {
  return CREATOR_CAPABILITY_MATRIX[platform]?.maturity === 'live'
}
