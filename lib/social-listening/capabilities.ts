// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/capabilities.ts
// Formal capability matrix — platforms × subdomains.
// Equivalent to Block 2's 5×6 marketplace capability matrix.
// ═══════════════════════════════════════════════════════════════════════

import { getSupportedPlatforms, getProvider } from './providers/registry'
import './providers/init'

export const SOCIAL_SUBDOMAINS = [
  'fetch_posts',
  'fetch_comments',
  'incremental_sync',
  'keyword_match',
  'creator_monitor',
  'hashtag_detect',
  'brand_mention_detect',
  'sentiment_analysis',
] as const

export type SocialSubdomain = (typeof SOCIAL_SUBDOMAINS)[number]

export type SocialCapabilityMatrix = Record<string, Record<SocialSubdomain, boolean>>

/** Build the platform × subdomain capability matrix. */
export function buildSocialCapabilityMatrix(): SocialCapabilityMatrix {
  const platforms = getSupportedPlatforms()
  const matrix: SocialCapabilityMatrix = {}

  for (const platform of platforms) {
    const adapter = getProvider(platform)
    if (!adapter) continue

    matrix[platform] = {
      fetch_posts: typeof adapter.fetchPosts === 'function',
      fetch_comments: typeof adapter.fetchComments === 'function',
      incremental_sync: typeof adapter.fetchPosts === 'function', // cursor-based
      keyword_match: true, // pipeline handles this generically
      creator_monitor: true,
      hashtag_detect: true,
      brand_mention_detect: true,
      sentiment_analysis: true, // quickSentiment available for all
    }
  }

  return matrix
}

export const SOCIAL_CAPABILITY_MATRIX = buildSocialCapabilityMatrix()

/** Check if a platform has a specific subdomain capability. */
export function hasSocialCapability(platform: string, subdomain: SocialSubdomain): boolean {
  return SOCIAL_CAPABILITY_MATRIX[platform]?.[subdomain] ?? false
}

/** Get all platforms that support a given subdomain. */
export function getPlatformsWithCapability(subdomain: SocialSubdomain): string[] {
  return Object.entries(SOCIAL_CAPABILITY_MATRIX)
    .filter(([, caps]) => caps[subdomain])
    .map(([platform]) => platform)
}
