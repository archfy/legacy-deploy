import { env } from '@/lib/env'
import { Resend } from 'resend'

const baseUrl = env.NEXT_PUBLIC_APP_URL ?? 'https://membros.brandlegacy.com.br'

export async function sendWelcomeEmail(opts: {
  email: string
  name: string
}): Promise<void> {
  if (!env.RESEND_API_KEY) return

  try {
    const resend = new Resend(env.RESEND_API_KEY)
    await resend.emails.send({
      from: 'BrandLegacy <noreply@brandlegacy.com.br>',
      to: opts.email,
      subject: 'Bem-vindo ao BrandLegacy Members!',
      html: buildWelcomeEmail(opts.name),
    })
  } catch (error) {
    console.error('[sendWelcomeEmail] Failed to send welcome email:', error)
  }
}

function buildWelcomeEmail(name: string): string {
  const dashboardUrl = `${baseUrl}/dashboard`

  return `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background-color:#050D07;">
  <div style="max-width:520px;margin:40px auto;background:#0F1911;border-radius:16px;border:1px solid rgba(255,255,255,0.08);overflow:hidden;">
    <div style="padding:32px 32px 24px;text-align:center;border-bottom:1px solid rgba(255,255,255,0.06);">
      <p style="color:#C9971A;font-size:22px;font-weight:700;margin:0 0 4px;letter-spacing:0.5px;">BrandLegacy</p>
      <p style="color:rgba(255,255,255,0.45);font-size:12px;margin:0;">Área de Membros</p>
    </div>
    <div style="padding:32px;">
      <h2 style="color:#FFFFFF;font-size:20px;margin:0 0 16px;">Bem-vindo, ${name}!</h2>
      <p style="color:rgba(255,255,255,0.7);font-size:14px;line-height:1.6;margin:0 0 8px;">
        Sua conta no <strong style="color:#C9971A;">BrandLegacy Members</strong> foi criada com sucesso.
      </p>
      <p style="color:rgba(255,255,255,0.5);font-size:13px;line-height:1.5;margin:0 0 24px;">
        Clique no botão abaixo para acessar seu dashboard e começar a explorar a plataforma.
      </p>
      <div style="text-align:center;margin:24px 0;">
        <a href="${dashboardUrl}" style="display:inline-block;padding:14px 36px;background:#C9971A;color:#050D07;font-size:15px;font-weight:700;border-radius:8px;text-decoration:none;">
          Acessar Dashboard &rarr;
        </a>
      </div>
      <p style="color:rgba(255,255,255,0.3);font-size:11px;text-align:center;margin:24px 0 0;">
        Se você não criou esta conta, pode ignorar este email.
      </p>
    </div>
    <div style="padding:16px 32px;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
      <p style="color:rgba(255,255,255,0.25);font-size:11px;margin:0;">BrandLegacy Members &middot; membros.brandlegacy.com.br</p>
    </div>
  </div>
</body>
</html>`
}
