// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/providers/instagram.ts
// Minimal Instagram provider adapter for social scan.
// Transplanted from: packages/connector-instagram (InstagramConnector)
// Adapted: no NestJS, no token manager (uses Block 1 credentials).
// ═══════════════════════════════════════════════════════════════════════

import type { RawPost, ProviderFetchResult } from '../capture/types'
import { logScan } from '../scan-observability'

const META_GRAPH_BASE = 'https://graph.facebook.com/v19.0'
const MEDIA_FIELDS = 'id,media_type,media_product_type,caption,timestamp,permalink,media_url,thumbnail_url,like_count,comments_count,username'

/**
 * Fetch recent posts from Instagram Graph API.
 * Returns raw posts + pagination cursor for delta sync.
 */
export async function fetchInstagramPosts(
  accessToken: string,
  igUserId: string,
  opts: { limit?: number; cursor?: string } = {},
): Promise<ProviderFetchResult> {
  const limit = opts.limit ?? 25
  const url = new URL(`${META_GRAPH_BASE}/${igUserId}/media`)
  url.searchParams.set('fields', MEDIA_FIELDS)
  url.searchParams.set('limit', String(limit))
  url.searchParams.set('access_token', accessToken)
  if (opts.cursor) url.searchParams.set('after', opts.cursor)

  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(15000) })

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    logScan('social_scan_failed', { data: { provider: 'instagram', status: res.status, body: body.substring(0, 200) } })
    throw new Error(`Instagram API ${res.status}: ${body.substring(0, 100)}`)
  }

  const data = await res.json() as {
    data?: Array<Record<string, unknown>>
    paging?: { cursors?: { after?: string }; next?: string }
  }

  const posts: RawPost[] = (data.data ?? []).map(p => ({
    id: String(p.id ?? ''),
    platform: 'instagram',
    media_type: String(p.media_type ?? ''),
    caption: String(p.caption ?? ''),
    timestamp: String(p.timestamp ?? ''),
    permalink: p.permalink ? String(p.permalink) : undefined,
    media_url: p.media_url ? String(p.media_url) : undefined,
    thumbnail_url: p.thumbnail_url ? String(p.thumbnail_url) : undefined,
    username: p.username ? String(p.username) : undefined,
    user_id: igUserId,
    like_count: typeof p.like_count === 'number' ? p.like_count : 0,
    comments_count: typeof p.comments_count === 'number' ? p.comments_count : 0,
    raw: p,
  }))

  return {
    posts,
    next_cursor: data.paging?.cursors?.after ?? null,
    has_more: !!data.paging?.next,
  }
}

/**
 * Fetch comments for a specific post.
 */
export async function fetchInstagramComments(
  accessToken: string,
  postId: string,
  limit = 50,
): Promise<Array<{ source_id: string; author_username: string; text: string; like_count: number; published_at: string }>> {
  const url = new URL(`${META_GRAPH_BASE}/${postId}/comments`)
  url.searchParams.set('fields', 'id,text,username,like_count,timestamp')
  url.searchParams.set('limit', String(limit))
  url.searchParams.set('access_token', accessToken)

  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(10000) })
  if (!res.ok) return []

  const data = await res.json() as { data?: Array<Record<string, unknown>> }
  return (data.data ?? []).map(c => ({
    source_id: String(c.id ?? ''),
    author_username: String(c.username ?? ''),
    text: String(c.text ?? ''),
    like_count: typeof c.like_count === 'number' ? c.like_count : 0,
    published_at: String(c.timestamp ?? new Date().toISOString()),
  }))
}
