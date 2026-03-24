/* ═══ MÓDULO: ObserverValidate ═══
   ID: M10 (partial — validation subsystem)
   ORIGEM: OP₇ Invariantes Executáveis
   DEPENDE DE: M01-M08
   RECEBE: none (self-contained validation)
   EXPÕE: __VALIDATE_OBSERVER_MODE__
   ESTADO: none (reads DB state)
   BINDINGS CONTRATUAIS: all
═══ */

import { createAdminClient } from '@/lib/supabase/admin'
import { isSuperAdminEmail, getSuperAdminEmail } from '@/lib/super-admin'
import { resolveObserverPermissions } from './permissions'
import { isWriteMethod, isObserverManagementRoute } from './guard'

type InvariantResult = {
  module: string
  description: string
  status: '✅' | '❌' | string
}

/**
 * Self-validation mechanism for the Sovereign Observer Mode.
 * Invocable in development to verify structural invariants.
 *
 * Per OP₇: this function MUST exist in the artifact.
 * It may be removed in production but MUST be present in delivery.
 */
export async function __VALIDATE_OBSERVER_MODE__(): Promise<InvariantResult[]> {
  const results: InvariantResult[] = []
  const db = createAdminClient()

  function assert(module: string, description: string, test: () => boolean | Promise<boolean>) {
    try {
      const result = test()
      if (result instanceof Promise) {
        return result.then(pass => {
          results.push({ module, description, status: pass ? '✅' : '❌' })
        }).catch(e => {
          results.push({ module, description, status: `💥 ${(e as Error).message}` })
        })
      }
      results.push({ module, description, status: result ? '✅' : '❌' })
    } catch (e) {
      results.push({ module, description, status: `💥 ${(e as Error).message}` })
    }
  }

  // M01: Identity — root owner exists and is not in any workspace_members
  assert('M01', 'Root owner email is defined', () => {
    return typeof getSuperAdminEmail() === 'string' && getSuperAdminEmail().includes('@')
  })

  assert('M01', 'isSuperAdminEmail validates correctly', () => {
    return isSuperAdminEmail(getSuperAdminEmail()) && !isSuperAdminEmail('random@evil.com')
  })

  // M02: Session — observer_sessions table exists
  await assert('M02', 'observer_sessions table is accessible', async () => {
    const { error } = await db.from('observer_sessions').select('id').limit(0)
    return !error
  })

  // M04: Permissions — view_profile resolves to valid permissions
  assert('M04', 'resolveObserverPermissions returns valid map for all profiles', () => {
    const profiles = ['owner', 'manager', 'collaborator', 'mentee', 'custom'] as const
    return profiles.every(p => {
      const perms = resolveObserverPermissions(p)
      return typeof perms === 'object' && perms !== null
    })
  })

  // M06: Mutation block — write methods are correctly identified
  assert('M06', 'isWriteMethod blocks POST/PUT/PATCH/DELETE', () => {
    return isWriteMethod('POST') && isWriteMethod('PUT') && isWriteMethod('PATCH') && isWriteMethod('DELETE')
  })

  assert('M06', 'isWriteMethod allows GET/HEAD/OPTIONS', () => {
    return !isWriteMethod('GET') && !isWriteMethod('HEAD') && !isWriteMethod('OPTIONS')
  })

  // M07: Invisibility — root owner NOT in workspace_members
  await assert('M07', 'Root owner has zero workspace memberships (as member, not admin)', async () => {
    const { data: profiles } = await db
      .from('profiles')
      .select('id')
      .eq('email', getSuperAdminEmail())
      .limit(1)
    if (!profiles?.length) return true // root owner profile doesn't exist yet = OK
    const rootId = profiles[0].id
    const { data: memberships } = await db
      .from('workspace_members')
      .select('id')
      .eq('user_id', rootId)
      .eq('is_active', true)
    return (memberships?.length ?? 0) === 0
  })

  // M08: Audit — observer_audit_log table exists
  await assert('M08', 'observer_audit_log table is accessible', async () => {
    const { error } = await db.from('observer_audit_log').select('id').limit(0)
    return !error
  })

  // Observer management routes are exempt from blocking
  assert('M06', 'Observer management routes are exempt from guard', () => {
    return isObserverManagementRoute('/api/admin/observer/start') &&
           isObserverManagementRoute('/api/admin/observer/stop') &&
           !isObserverManagementRoute('/api/influencers')
  })

  // Print results
  const failures = results.filter(r => r.status !== '✅')
  if (failures.length === 0) {
    console.log('✅ ALL OBSERVER MODE INVARIANTS PASSED')
  } else {
    console.log(`❌ ${failures.length} FAILURE(S) DETECTED`)
  }
  console.table(results)

  return results
}
