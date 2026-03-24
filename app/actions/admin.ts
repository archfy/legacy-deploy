'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { normalizeModuleWriteInput } from '@/lib/module-rules'
import {
  canAssignInternalRole,
  isAdminLike,
  isInternalTeamManager,
  isSuperAdminEmail,
} from '@/lib/super-admin'
import type { AdminRole } from '@/lib/types/database'

function nowMs() {
  return new Date().getTime()
}

async function requireAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Não autenticado')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (!isAdminLike(profile?.role, user.email)) throw new Error('Acesso negado')
  return { supabase, user }
}

async function requireTeamManager() {
  const { supabase, user } = await requireAdmin()
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, admin_role')
    .eq('id', user.id)
    .single()

  if (!isInternalTeamManager(profile?.admin_role, user.email)) {
    throw new Error('Acesso negado')
  }

  return {
    supabase,
    user,
    actorAdminRole: profile?.admin_role ?? null,
  }
}

async function getProfileTarget(userId: string) {
  const adminSupabase = createAdminClient()
  const { data, error } = await adminSupabase
    .from('profiles')
    .select('id, email, role, admin_role, is_active')
    .eq('id', userId)
    .single()

  return { adminSupabase, data, error }
}

// ============================================================
// ALUNOS
// ============================================================

export async function toggleStudentActive(studentId: string, isActive: boolean) {
  const { supabase, user } = await requireAdmin()
  const { data: target, error: targetError } = await getProfileTarget(studentId)

  if (targetError) return { error: targetError.message }
  if (!target) return { error: 'Usuário não encontrado.' }
  if (isSuperAdminEmail(target.email)) return { error: 'Acesso negado.' }
  if (target.role === 'admin' && !isSuperAdminEmail(user.email)) {
    return { error: 'Somente o super admin pode alterar contas administrativas.' }
  }

  const { error } = await supabase
    .from('profiles')
    .update({ is_active: !isActive })
    .eq('id', studentId)

  if (error) return { error: error.message }

  revalidatePath('/admin/alunos')
  return { success: true }
}

export async function setStudentRole(studentId: string, role: 'student' | 'admin') {
  const { supabase, user } = await requireAdmin()
  const { data: target, error: targetError } = await getProfileTarget(studentId)

  if (targetError) return { error: targetError.message }
  if (!target) return { error: 'Usuário não encontrado.' }
  if (isSuperAdminEmail(target.email)) return { error: 'Acesso negado.' }

  const isSuperAdmin = isSuperAdminEmail(user.email)
  if (!isSuperAdmin) {
    return { error: 'Somente o super admin pode alterar contas do tipo admin.' }
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      role,
      admin_role: role === 'admin' ? 'admin' : target.admin_role,
    })
    .eq('id', studentId)

  if (error) return { error: error.message }

  revalidatePath('/admin/alunos')
  return { success: true }
}

// ============================================================
// MÓDULOS
// ============================================================

export async function createModule(formData: FormData) {
  const { supabase } = await requireAdmin()
  const normalized = normalizeModuleWriteInput({
    contentType: formData.get('content_type') as string | null,
    category: formData.get('category') as string | null,
    minPlan: formData.get('min_plan') as string | null,
  })

  const { error, data } = await supabase
    .from('modules')
    .insert({
      title: formData.get('title') as string,
      description: (formData.get('description') as string) || null,
      order_index: Number(formData.get('order_index') ?? 0),
      is_published: formData.get('is_published') === 'true',
      content_type: normalized.contentType,
      min_plan: normalized.minPlan,
      category: normalized.category,
    })
    .select()
    .single()

  if (error) return { error: error.message }

  revalidatePath('/admin/modulos')
  return { success: true, id: data.id }
}

export async function updateModule(id: string, formData: FormData) {
  const { supabase } = await requireAdmin()
  const normalized = normalizeModuleWriteInput({
    contentType: formData.get('content_type') as string | null,
    category: formData.get('category') as string | null,
    minPlan: formData.get('min_plan') as string | null,
  })

  const { error } = await supabase
    .from('modules')
    .update({
      title: formData.get('title') as string,
      description: (formData.get('description') as string) || null,
      order_index: Number(formData.get('order_index') ?? 0),
      is_published: formData.get('is_published') === 'true',
      content_type: normalized.contentType,
      min_plan: normalized.minPlan,
      category: normalized.category,
    })
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/admin/modulos')
  revalidatePath(`/admin/modulos/${id}`)
  return { success: true }
}

export async function deleteModule(id: string) {
  const { supabase } = await requireAdmin()

  const { error } = await supabase.from('modules').delete().eq('id', id)
  if (error) return { error: error.message }

  revalidatePath('/admin/modulos')
  return { success: true }
}

export async function toggleModulePublished(id: string, current: boolean) {
  const { supabase } = await requireAdmin()

  const { error } = await supabase
    .from('modules')
    .update({ is_published: !current })
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/admin/modulos')
  return { success: true }
}

// ============================================================
// AULAS
// ============================================================

export async function createLesson(moduleId: string, formData: FormData) {
  const { supabase } = await requireAdmin()

  const { error, data } = await supabase
    .from('lessons')
    .insert({
      module_id: moduleId,
      title: formData.get('title') as string,
      description: (formData.get('description') as string) || null,
      video_url: (formData.get('video_url') as string) || null,
      video_type: (formData.get('video_type') as 'youtube' | 'panda') ?? 'youtube',
      duration_minutes: Number(formData.get('duration_minutes') ?? 0),
      order_index: Number(formData.get('order_index') ?? 0),
      is_published: formData.get('is_published') === 'true',
    })
    .select()
    .single()

  if (error) return { error: error.message }

  revalidatePath(`/admin/modulos/${moduleId}`)
  return { success: true, id: data.id }
}

export async function updateLesson(lessonId: string, moduleId: string, formData: FormData) {
  const { supabase } = await requireAdmin()

  const { error } = await supabase
    .from('lessons')
    .update({
      title: formData.get('title') as string,
      description: (formData.get('description') as string) || null,
      video_url: (formData.get('video_url') as string) || null,
      video_type: (formData.get('video_type') as 'youtube' | 'panda') ?? 'youtube',
      duration_minutes: Number(formData.get('duration_minutes') ?? 0),
      order_index: Number(formData.get('order_index') ?? 0),
      is_published: formData.get('is_published') === 'true',
    })
    .eq('id', lessonId)

  if (error) return { error: error.message }

  revalidatePath(`/admin/modulos/${moduleId}`)
  return { success: true }
}

export async function deleteLesson(lessonId: string, moduleId: string) {
  const { supabase } = await requireAdmin()

  const { error } = await supabase.from('lessons').delete().eq('id', lessonId)
  if (error) return { error: error.message }

  revalidatePath(`/admin/modulos/${moduleId}`)
  return { success: true }
}

export async function toggleLessonPublished(lessonId: string, moduleId: string, current: boolean) {
  const { supabase } = await requireAdmin()

  const { error } = await supabase
    .from('lessons')
    .update({ is_published: !current })
    .eq('id', lessonId)

  if (error) return { error: error.message }

  revalidatePath(`/admin/modulos/${moduleId}`)
  return { success: true }
}

// ============================================================
// MATERIAIS
// ============================================================

export async function createMaterial(formData: FormData) {
  const { supabase } = await requireAdmin()

  const file = formData.get('file') as File
  const lessonId = (formData.get('lesson_id') as string) || null
  const moduleId = (formData.get('module_id') as string) || null
  const title = formData.get('title') as string

  if (!file || file.size === 0) return { error: 'Nenhum arquivo selecionado' }

  // Upload para o Supabase Storage
  const fileName = `${nowMs()}-${file.name.replace(/\s+/g, '-')}`
  const path = lessonId ? `lessons/${lessonId}/${fileName}` : `modules/${moduleId}/${fileName}`

  const { error: uploadError } = await supabase.storage
    .from('materials')
    .upload(path, file)

  if (uploadError) return { error: uploadError.message }

  // URL pública (signed URL de 1 ano para downloads)
  const { data: urlData } = await supabase.storage
    .from('materials')
    .createSignedUrl(path, 60 * 60 * 24 * 365)

  const fileUrl = urlData?.signedUrl ?? path

  const { error } = await supabase.from('materials').insert({
    title,
    file_url: fileUrl,
    file_size_kb: Math.round(file.size / 1024),
    lesson_id: lessonId,
    module_id: moduleId,
  })

  if (error) return { error: error.message }

  if (lessonId) revalidatePath(`/admin/modulos`)
  if (moduleId) revalidatePath(`/admin/modulos/${moduleId}`)

  return { success: true }
}

export async function deleteMaterial(materialId: string, moduleId?: string) {
  const { supabase } = await requireAdmin()

  const { error } = await supabase.from('materials').delete().eq('id', materialId)
  if (error) return { error: error.message }

  if (moduleId) revalidatePath(`/admin/modulos/${moduleId}`)
  return { success: true }
}

// ============================================================
// CRIAR MEMBRO DA EQUIPE
// ============================================================

export async function createTeamMember(
  name: string,
  email: string,
  cargo: string,
  adminRole: AdminRole,
) {
  const { user, actorAdminRole } = await requireTeamManager()
  const adminSupabase = createAdminClient()
  const normalizedEmail = email.trim().toLowerCase()

  if (!name.trim() || !email.trim()) return { error: 'Nome e email são obrigatórios.' }
  if (isSuperAdminEmail(normalizedEmail)) return { error: 'Email reservado.' }
  if (!canAssignInternalRole(actorAdminRole, user.email, adminRole)) {
    return { error: 'Acesso negado.' }
  }

  const password = `${globalThis.crypto.randomUUID().replace(/-/g, '').slice(-8)}A1!`

  const { data: authData, error: authError } = await adminSupabase.auth.admin.createUser({
    email: normalizedEmail,
    password,
    email_confirm: true,
    user_metadata: { name: name.trim() },
  })

  if (authError) return { error: authError.message }

  const userId = authData.user.id

  const { error: profileError } = await adminSupabase.from('profiles').upsert(
    {
      id: userId,
      email: normalizedEmail,
      name: name.trim(),
      role: 'admin',
      admin_role: adminRole,
      is_active: true,
    },
    { onConflict: 'id' },
  )

  if (profileError) {
    await adminSupabase.auth.admin.deleteUser(userId)
    return { error: `Erro ao criar perfil: ${profileError.message}` }
  }

  revalidatePath('/admin/equipe')
  return {
    success: true,
    credentials: { name: name.trim(), email: normalizedEmail, password, cargo, userId },
  }
}

// ============================================================
// ADMIN ROLE
// ============================================================

export async function updateAdminRole(userId: string, adminRole: AdminRole) {
  const { user, actorAdminRole } = await requireTeamManager()
  const { adminSupabase, data: target, error: targetError } = await getProfileTarget(userId)

  if (targetError) return { error: targetError.message }
  if (!target) return { error: 'Membro não encontrado.' }
  if (target.role !== 'admin') return { error: 'Somente perfis internos podem ser alterados.' }
  if (isSuperAdminEmail(target.email)) return { error: 'Acesso negado.' }
  if (!canAssignInternalRole(actorAdminRole, user.email, adminRole)) {
    return { error: 'Acesso negado.' }
  }
  if (!isSuperAdminEmail(user.email) && target.admin_role === 'admin') {
    return { error: 'Somente o super admin pode alterar outro admin.' }
  }

  const { error } = await adminSupabase
    .from('profiles')
    .update({ admin_role: adminRole })
    .eq('id', userId)

  if (error) return { error: error.message }

  revalidatePath('/admin/equipe')
  return { success: true }
}
