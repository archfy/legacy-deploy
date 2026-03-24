/* eslint-disable @typescript-eslint/no-explicit-any */
import { logSocial } from '@/lib/social-listening/observability'
import { parseBody, socialSchemas } from '@/lib/api-schemas'
import { isActiveIntegration } from '@/lib/integrations/status-model'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { callInstagramGraph } from '@/lib/instagram-graph'
import { safeErrorMessage } from '@/lib/security'

const SIX_HOURS_MS = 6 * 60 * 60 * 1000

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, socialSchemas.socialSync)
  if (parsed.error) return parsed.error
  const body = parsed.data
  const { workspace_id } = body

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // 1. Get access_token and ig_user_id from workspace_integrations
  const { data: integration, error: intError } = await createAdminClient()
    .from('workspace_integrations')
    .select('access_token, metadata, status')
    .eq('workspace_id', auth.workspaceId)
    .eq('provider', 'meta_ads')
    .single()

  if (intError || !integration) {
    return NextResponse.json({ error: 'Meta Ads integration not found' }, { status: 404 })
  }
  if (!isActiveIntegration(integration.status)) {
    return NextResponse.json({ error: 'Integration is disconnected' }, { status: 400 })
  }

  const accessToken = integration.access_token
  if (!accessToken) {
    return NextResponse.json({ error: 'Missing access token' }, { status: 400 })
  }
  const igUserId = String(integration.metadata?.ig_user_id ?? '')
  if (!igUserId) {
    return NextResponse.json({
      error: 'IG Business Account not found. Reconnect Meta integration.',
    }, { status: 400 })
  }

  // 2. Get social listening config
  const { data: config } = await createAdminClient()
    .from('social_listening_config')
    .select('*')
    .eq('workspace_id', auth.workspaceId)
    .single()

  // 3. Smart sync: skip if last sync < 6h ago
  const now = new Date()
  if (config?.last_sync_mentions) {
    const lastSync = new Date(config.last_sync_mentions)
    if (now.getTime() - lastSync.getTime() < SIX_HOURS_MS) {
      return NextResponse.json({
        message: 'Sync skipped — last sync was less than 6 hours ago',
        last_sync: config.last_sync_mentions,
      })
    }
  }

  const mentionsToUpsert: any[] = []
  let syncError: string | null = null

  try {
    // 4. Fetch mentions by @handle (tagged media)
    try {
      const taggedRes = await callInstagramGraph(
        `/${igUserId}/tags`,
        accessToken,
        {
          fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,username,like_count,comments_count',
        }
      )
      const taggedMedia = taggedRes.data || []
      for (const media of taggedMedia) {
        mentionsToUpsert.push({
          workspace_id: auth.workspaceId,
          platform: 'instagram',
          media_id: media.id,
          media_type: media.media_type?.toLowerCase() || null,
          media_url: media.media_url || null,
          thumbnail_url: media.thumbnail_url || null,
          permalink: media.permalink || null,
          caption: media.caption || null,
          username: media.username || null,
          mention_type: 'tag',
          hashtag: null,
          like_count: media.like_count || 0,
          comments_count: media.comments_count || 0,
          timestamp: media.timestamp || now.toISOString(),
          updated_at: now.toISOString(),
        })
      }
    } catch (err: any) {
      if (err.message === 'TOKEN_EXPIRED') throw err
      if (err.message === 'PERMISSIONS_PENDING') {
        syncError = 'PERMISSIONS_PENDING'
      } else {
        logSocial('sync_warn', { level: 'warn', message: `sync_warn` })
      }
    }

    // 5. Fetch hashtag mentions
    const igHashtags = config?.ig_hashtags || []
    for (const hashtag of igHashtags) {
      try {
        // Search for hashtag ID
        const hashSearch = await callInstagramGraph(
          '/ig_hashtag_search',
          accessToken,
          { q: hashtag, user_id: igUserId }
        )
        const hashtagId = hashSearch.data?.[0]?.id
        if (!hashtagId) continue

        // Get recent media for this hashtag
        const recentRes = await callInstagramGraph(
          `/${hashtagId}/recent_media`,
          accessToken,
          {
            user_id: igUserId,
            fields: 'id,caption,media_type,media_url,thumbnail_url,timestamp,like_count,comments_count',
          }
        )
        const recentMedia = recentRes.data || []
        for (const media of recentMedia) {
          mentionsToUpsert.push({
            workspace_id: auth.workspaceId,
            platform: 'instagram',
            media_id: media.id,
            media_type: media.media_type?.toLowerCase() || null,
            media_url: media.media_url || null,
            thumbnail_url: media.thumbnail_url || null,
            permalink: media.permalink || null,
            caption: media.caption || null,
            username: media.username || null,
            mention_type: 'hashtag',
            hashtag,
            like_count: media.like_count || 0,
            comments_count: media.comments_count || 0,
            timestamp: media.timestamp || now.toISOString(),
            updated_at: now.toISOString(),
          })
        }
      } catch (err: any) {
        if (err.message === 'TOKEN_EXPIRED') throw err
        logSocial('sync_warn', { level: 'warn', message: `sync_warn` })
      }
    }

    // 6. Upsert mentions (batch)
    if (mentionsToUpsert.length > 0) {
      const { error: upsertError } = await createAdminClient()
        .from('social_mentions')
        .upsert(mentionsToUpsert, {
          onConflict: 'workspace_id: auth.workspaceId,platform,media_id',
          ignoreDuplicates: false,
        })

      if (upsertError) {
        logSocial('sync_error', { level: 'error', message: `sync_error` })
      }
    }

    // 7. Update last sync timestamps
    await createAdminClient()
      .from('social_listening_config')
      .upsert({
        workspace_id: auth.workspaceId,
        last_sync_mentions: now.toISOString(),
        last_sync_hashtags: igHashtags.length > 0 ? now.toISOString() : (config?.last_sync_hashtags || null),
        updated_at: now.toISOString(),
      }, { onConflict: 'workspace_id' })

    if (syncError === 'PERMISSIONS_PENDING') {
      return NextResponse.json({
        error: 'PERMISSIONS_PENDING',
        synced: mentionsToUpsert.length,
      }, { status: 403 })
    }

    return NextResponse.json({
      message: 'Sync completed',
      synced: mentionsToUpsert.length,
    })
  } catch (err: any) {
    // Token expired — mark integration as disconnected
    if (err.message === 'TOKEN_EXPIRED') {
      await createAdminClient()
        .from('workspace_integrations')
        .update({ status: 'disconnected', updated_at: now.toISOString() })
        .eq('workspace_id', auth.workspaceId)
        .eq('provider', 'meta_ads')

      return NextResponse.json({ error: 'TOKEN_EXPIRED' }, { status: 401 })
    }

    logSocial('sync_error', { level: 'error', message: `sync_error` })
    return NextResponse.json({ error: safeErrorMessage(err) }, { status: 500 })
  }
}
