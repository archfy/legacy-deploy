import { redirect } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { getAssignableInternalRoles, isAdminLike, isInternalTeamManager, isSuperAdminEmail, isVisibleInternalProfile } from '@/lib/super-admin'
import EquipeClient from './EquipeClient'

export default async function EquipePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, admin_role')
    .eq('id', user.id)
    .single()

  if (!isAdminLike(profile?.role, user.email)) redirect('/dashboard')

  const adminSupabase = createAdminClient()

  const { data: admins } = await adminSupabase
    .from('profiles')
    .select('id, name, email, avatar_url, admin_role')
    .eq('role', 'admin')
    .order('name')

  const visibleAdmins = (admins ?? []).filter((admin) => isVisibleInternalProfile(admin.email))
  const canManageTeam = isInternalTeamManager(profile?.admin_role, user.email)
  const canManageAdmins = isSuperAdminEmail(user.email)
  const assignableRoles = getAssignableInternalRoles(profile?.admin_role, user.email)

  return (
    <div className="animate-fade-in">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-text-primary">Equipe</h1>
        <p className="text-text-secondary mt-1">Gerencie os níveis de acesso da equipe administrativa.</p>
      </div>

      <EquipeClient
        admins={visibleAdmins}
        canManageTeam={canManageTeam}
        canManageAdmins={canManageAdmins}
        assignableRoles={assignableRoles}
      />
    </div>
  )
}
