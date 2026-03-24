// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/providers/init.ts
// Registers all provider adapters with maturity levels.
// Both Instagram and TikTok are production — real API implementations.
// ═══════════════════════════════════════════════════════════════════════

import { registerProvider } from './registry'
import { fetchInstagramPosts, fetchInstagramComments } from './instagram'
import { fetchTikTokPosts, fetchTikTokComments } from './tiktok'

registerProvider({
  id: 'instagram',
  platform: 'instagram',
  integrationProvider: 'meta_ads',
  requiredMetadata: ['ig_user_id'],
  maturity: 'production',
  fetchPosts: fetchInstagramPosts,
  fetchComments: fetchInstagramComments,
})

registerProvider({
  id: 'tiktok',
  platform: 'tiktok',
  integrationProvider: 'tiktok_ads',
  requiredMetadata: ['tiktok_user_id'],
  maturity: 'production',
  fetchPosts: fetchTikTokPosts,
  fetchComments: fetchTikTokComments,
})
