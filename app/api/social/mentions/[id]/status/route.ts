import { logSocial } from '@/lib/social-listening/observability'
import { parseBody, socialSchemas } from '@/lib/api-schemas'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { safeErrorMessage } from '@/lib/security'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  logSocial('social_mentions_status_patch_called', {})
  const { id } = await params
  const parsed = await parseBody(req, socialSchemas.mentionStatusUpdate)
  if (parsed.error) return parsed.error
  const body = parsed.data
  const { status } = body

  if (!status) {
    return NextResponse.json({ error: 'status required' }, { status: 400 })
  }

  const validStatuses = ['new', 'analyzing', 'editing', 'testing', 'published', 'discarded']
  if (!validStatuses.includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
  }

  // Get the mention to verify workspace access
  const { data: mention, error: fetchError } = await createAdminClient()
    .from('social_mentions')
    .select('workspace_id')
    .eq('id', id)
    .single()

  if (fetchError || !mention) {
    return NextResponse.json({ error: 'Mention not found' }, { status: 404 })
  }

  const auth = await verifyWorkspaceAccess(mention.workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'social_listening')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // Update status
  const { data, error } = await createAdminClient()
    .from('social_mentions')
    .update({
      status,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: safeErrorMessage(error) }, { status: 500 })

  // If status = 'analyzing', trigger analysis
  if (status === 'analyzing') {
    try {
      const origin = req.nextUrl.origin
      fetch(`${origin}/api/social/mentions/${id}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: mention.workspace_id }),
      }).catch(() => {}) // fire-and-forget
    } catch { /* ignore */ }
  }

  return NextResponse.json(data)
}
