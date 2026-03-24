// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/providers/tiktok.ts
// TikTok provider adapter — real implementation using TikTok API v2.
//
// Endpoints:
//   POST /v2/video/list/     → user's published videos
//   POST /v2/comment/list/   → comments on a video
//
// Auth: OAuth 2.0 Bearer token in Authorization header.
// Pagination: cursor-based (cursor + has_more in response).
// Rate limits: 600 QPM for video/list, 600 QPM for comment/list.
// ═══════════════════════════════════════════════════════════════════════

import type { RawPost, ProviderFetchResult } from '../capture/types'
import { logScan } from '../scan-observability'

const TIKTOK_API_BASE = 'https://open.tiktokapis.com/v2'

// Fields requested from TikTok API
const VIDEO_FIELDS = [
  'id', 'title', 'video_description', 'create_time',
  'share_url', 'cover_image_url', 'like_count', 'comment_count',
  'share_count', 'view_count', 'duration',
].join(',')

export type TikTokVideoResponse = {
  data: {
    videos: Array<{
      id: string
      title?: string
      video_description?: string
      create_time: number // unix timestamp
      share_url?: string
      cover_image_url?: string
      like_count?: number
      comment_count?: number
      share_count?: number
      view_count?: number
      duration?: number
    }>
    cursor: number
    has_more: boolean
  }
  error: { code: string; message: string; log_id: string }
}

export type TikTokCommentResponse = {
  data: {
    comments: Array<{
      id: string
      text: string
      create_time: number
      like_count?: number
      parent_comment_id?: string
      user?: { display_name?: string; username?: string }
    }>
    cursor: number
    has_more: boolean
  }
  error: { code: string; message: string; log_id: string }
}

/**
 * Fetch published videos from TikTok API v2.
 * Uses POST /v2/video/list/ with cursor-based pagination.
 */
export async function fetchTikTokPosts(
  accessToken: string,
  userId: string,
  opts: { cursor?: string; limit?: number } = {},
): Promise<ProviderFetchResult> {
  const limit = Math.min(opts.limit ?? 20, 20) // TikTok max per page = 20

  const body: Record<string, unknown> = {
    max_count: limit,
  }
  if (opts.cursor) {
    body.cursor = parseInt(opts.cursor, 10)
  }

  const res = await fetch(`${TIKTOK_API_BASE}/video/list/?fields=${VIDEO_FIELDS}`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })

  if (!res.ok) {
    const errBody = await res.text().catch(() => '')
    logScan('social_scan_failed', {
      level: 'error',
      data: { provider: 'tiktok', status: res.status, body: errBody.substring(0, 200) },
    })

    // Classify TikTok errors
    if (res.status === 401) throw new Error(`TikTok: token inválido ou expirado (HTTP 401)`)
    if (res.status === 429) throw new Error(`TikTok: rate limit atingido (HTTP 429)`)
    if (res.status >= 500) throw new Error(`TikTok: erro no servidor (HTTP ${res.status})`)
    throw new Error(`TikTok API ${res.status}: ${errBody.substring(0, 100)}`)
  }

  const data = await res.json() as TikTokVideoResponse

  if (data.error?.code && data.error.code !== 'ok') {
    logScan('social_scan_failed', {
      level: 'error',
      data: { provider: 'tiktok', error_code: data.error.code, message: data.error.message },
    })
    throw new Error(`TikTok API error: ${data.error.code} — ${data.error.message}`)
  }

  const videos = data.data?.videos ?? []

  const posts: RawPost[] = videos.map(v => ({
    id: v.id,
    platform: 'tiktok',
    media_type: 'VIDEO',
    caption: v.video_description ?? v.title ?? '',
    timestamp: new Date(v.create_time * 1000).toISOString(),
    permalink: v.share_url ?? undefined,
    media_url: undefined, // TikTok doesn't return direct video URLs via API v2
    thumbnail_url: v.cover_image_url ?? undefined,
    username: undefined, // set by caller from metadata
    user_id: userId,
    like_count: v.like_count ?? 0,
    comments_count: v.comment_count ?? 0,
    raw: v as unknown as Record<string, unknown>,
  }))

  const nextCursor = data.data?.has_more ? String(data.data.cursor) : null

  logScan('social_scan_started', {
    data: { provider: 'tiktok', fetched: posts.length, has_more: data.data?.has_more ?? false },
  })

  return {
    posts,
    next_cursor: nextCursor,
    has_more: data.data?.has_more ?? false,
  }
}

/**
 * Fetch comments for a TikTok video.
 * Uses POST /v2/comment/list/ with cursor-based pagination.
 */
export async function fetchTikTokComments(
  accessToken: string,
  videoId: string,
  limit = 50,
): Promise<Array<{
  source_id: string
  author_username: string
  text: string
  like_count: number
  published_at: string
  is_reply: boolean
  parent_id: string | null
}>> {
  const body: Record<string, unknown> = {
    video_id: videoId,
    max_count: Math.min(limit, 50), // TikTok max per page = 50
  }

  const commentFields = 'id,text,create_time,like_count,parent_comment_id,user'

  const res = await fetch(`${TIKTOK_API_BASE}/comment/list/?fields=${commentFields}`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  })

  if (!res.ok) {
    logScan('social_scan_failed', {
      level: 'warn',
      data: { provider: 'tiktok', endpoint: 'comment/list', status: res.status },
    })
    return []
  }

  const data = await res.json() as TikTokCommentResponse

  if (data.error?.code && data.error.code !== 'ok') return []

  return (data.data?.comments ?? []).map(c => ({
    source_id: c.id,
    author_username: c.user?.username ?? c.user?.display_name ?? 'unknown',
    text: c.text,
    like_count: c.like_count ?? 0,
    published_at: new Date(c.create_time * 1000).toISOString(),
    is_reply: !!c.parent_comment_id,
    parent_id: c.parent_comment_id ?? null,
  }))
}
