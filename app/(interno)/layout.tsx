import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isInternalLike } from '@/lib/super-admin'
import InternoLayoutShell from './InternoLayoutShell'

export default async function InternoLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('name, role')
    .eq('id', user.id)
    .single()

  if (!profile || !isInternalLike(profile.role, user.email)) redirect('/dashboard')

  return (
    <InternoLayoutShell profile={profile as { name: string; role: string }}>
      {children}
    </InternoLayoutShell>
  )
}
