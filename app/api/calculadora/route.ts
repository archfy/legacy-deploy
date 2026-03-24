import { logPerformance } from '@/lib/performance/observability'
import { parseBody, calcSchemas } from '@/lib/api-schemas'
import { NextRequest, NextResponse } from 'next/server'
import { verifyWorkspaceAccess, checkPermission } from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Json, MediaPlan } from '@/lib/types/database'

function getAdminSupabase() {
  return createAdminClient()
}

function extractCalculatorData(metadata: Json): Json | null {
  if (!metadata || Array.isArray(metadata) || typeof metadata !== 'object') {
    return null
  }

  const value = metadata.calculadora_estrategica
  return value ?? null
}

// GET: load calculator data from media_plans metadata
export async function GET(req: NextRequest) {
  logPerformance('calculadora_get_called', {})
  const workspace_id = req.nextUrl.searchParams.get('workspace_id')
  if (!workspace_id) {
    return NextResponse.json({ error: 'workspace_id required' }, { status: 400 })
  }

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const adminSupabase = getAdminSupabase()
  const { data } = await adminSupabase
    .from('media_plans')
    .select('id, metadata')
    .eq('workspace_id', workspace_id!)
    .eq('plan_type', 'calculator')
    .single()

  const plan = data as Pick<MediaPlan, 'id' | 'metadata'> | null
  return NextResponse.json({ data: plan ? extractCalculatorData(plan.metadata) : null })
}

// PATCH: save calculator data to media_plans metadata
export async function PATCH(req: NextRequest) {
  logPerformance('calculadora_patch_called', {})
  const parsed = await parseBody(req, calcSchemas.calculadora)
  if (parsed.error) return parsed.error
  const body = parsed.data
  const { workspace_id, data: calcData } = body as { workspace_id?: string; data?: Json }
  if (!workspace_id) {
    return NextResponse.json({ error: 'workspace_id required' }, { status: 400 })
  }

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'business_plan.roas_cac_planner')) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })

  const adminSupabase = getAdminSupabase()
  // Try to update existing
  const { data: existing } = await adminSupabase
    .from('media_plans')
    .select('id')
    .eq('workspace_id', workspace_id)
    .eq('plan_type', 'calculator')
    .single()

  if (existing) {
    await adminSupabase
      .from('media_plans')
      .update({ metadata: { calculadora_estrategica: calcData }, updated_at: new Date().toISOString() })
      .eq('id', existing.id)
  } else {
    // Create new plan record for calculator
    const year = new Date().getFullYear()
    await adminSupabase
      .from('media_plans')
      .insert({
        workspace_id,
        year,
        plan_type: 'calculator',
        data: {},
        metadata: { calculadora_estrategica: calcData },
      })
  }

  return NextResponse.json({ success: true })
}

// DELETE: clear calculator data
export async function DELETE(req: NextRequest) {
  logPerformance('calculadora_delete_called', {})
  const { workspace_id } = await req.json() as { workspace_id?: string }
  if (!workspace_id) {
    return NextResponse.json({ error: 'workspace_id required' }, { status: 400 })
  }

  const auth = await verifyWorkspaceAccess(workspace_id)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!checkPermission(auth, 'business_plan.roas_cac_planner')) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })

  const adminSupabase = getAdminSupabase()
  await adminSupabase
    .from('media_plans')
    .update({ metadata: { calculadora_estrategica: null }, updated_at: new Date().toISOString() })
    .eq('workspace_id', workspace_id)
    .eq('plan_type', 'calculator')

  return NextResponse.json({ success: true })
}
