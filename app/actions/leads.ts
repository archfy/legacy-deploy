'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { headers } from 'next/headers'
import { rateLimit } from '@/lib/rate-limit'

export async function captureLead(fields: {
  name: string
  email: string
  phone: string | null
  module_id: string
  utm_source: string | null
  utm_campaign: string | null
}) {
  // ── Input validation ──
  if (!fields.name?.trim() || !fields.email?.trim() || !fields.module_id?.trim()) {
    return { error: 'Campos obrigatórios faltando' }
  }
  if (fields.name.length > 200 || fields.email.length > 200) {
    return { error: 'Dados inválidos' }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
    return { error: 'Email inválido' }
  }

  // ── Rate limit by IP (10 leads/min) ──
  const hdrs = await headers()
  const ip = hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  const rl = await rateLimit(`lead:${ip}`, { limit: 10, windowSeconds: 60 })
  if (!rl.success) {
    return { error: 'Muitas tentativas. Aguarde um momento.' }
  }

  const adminSupabase = createAdminClient()

  const { error } = await adminSupabase
    .from('leads')
    .upsert(
      {
        name: fields.name.trim().slice(0, 200),
        email: fields.email.trim().toLowerCase().slice(0, 200),
        phone: fields.phone?.trim().slice(0, 30) || null,
        module_id: fields.module_id,
        utm_source: fields.utm_source?.slice(0, 200) || null,
        utm_campaign: fields.utm_campaign?.slice(0, 200) || null,
      },
      { onConflict: 'email,module_id' }
    )

  if (error) return { error: 'Erro ao processar. Tente novamente.' }
  return { success: true }
}
