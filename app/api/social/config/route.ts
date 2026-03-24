import { logSocial } from '@/lib/social-listening/observability'
import { parseBody, socialSchemas } from '@/lib/api-schemas'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyWorkspaceAccess, checkPermission, canWrite } from '@/lib/api-auth'
import { safeErrorMessage } from '@/lib/security'

export async function GET(req: NextRequest) {
  logSocial('social_config_get_called', {})
  const { searchParams } = new URL(req.url)
  const workspace_id = searchParams.get('workspace_id')

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data, error } = await createAdminClient()
    .from('social_listening_config')
    .select('*')
    .eq('workspace_id', auth.workspaceId)
    .single()

  if (error && error.code !== 'PGRST116') {
    return NextResponse.json({ error: safeErrorMessage(error) }, { status: 500 })
  }

  // Return default if none exists
  return NextResponse.json(data || {
    workspace_id: auth.workspaceId,
    ig_hashtags: [],
    tiktok_hashtags: [],
    last_sync_mentions: null,
    last_sync_hashtags: null,
  })
}

export async function PUT(req: NextRequest) {
  logSocial('social_config_put_called', {})
  const parsed = await parseBody(req, socialSchemas.socialConfig)
  if (parsed.error) return parsed.error
  const body = parsed.data
  const { workspace_id, ig_hashtags, tiktok_hashtags } = body

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (!canWrite(auth)) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })

  // Validate hashtag limits
  if (ig_hashtags && ig_hashtags.length > 30) {
    return NextResponse.json({ error: 'Maximum 30 Instagram hashtags allowed' }, { status: 400 })
  }
  if (tiktok_hashtags && tiktok_hashtags.length > 30) {
    return NextResponse.json({ error: 'Maximum 30 TikTok hashtags allowed' }, { status: 400 })
  }

  // Clean hashtags: remove # prefix, lowercase, trim
  const cleanHashtags = (tags: string[]) =>
    tags.map((t: string) => t.replace(/^#/, '').toLowerCase().trim()).filter(Boolean)

  const { data, error } = await createAdminClient()
    .from('social_listening_config')
    .upsert({
      workspace_id: auth.workspaceId,
      ig_hashtags: cleanHashtags(ig_hashtags || []),
      tiktok_hashtags: cleanHashtags(tiktok_hashtags || []),
      updated_at: new Date().toISOString(),
    }, { onConflict: 'workspace_id' })
    .select()
    .single()

  if (error) return NextResponse.json({ error: safeErrorMessage(error) }, { status: 500 })
  return NextResponse.json(data)
}
