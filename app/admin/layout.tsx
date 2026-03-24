import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isAdminLike, isInternalTeamManager } from '@/lib/super-admin'
import AdminLayoutShell from './AdminLayoutShell'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('name, role, admin_role')
    .eq('id', user.id)
    .single()

  if (!isAdminLike(profile?.role, user.email)) redirect('/dashboard')

  return (
    <AdminLayoutShell profile={profile} canManageTeam={isInternalTeamManager(profile?.admin_role, user.email)}>
      {children}
    </AdminLayoutShell>
  )
}
