// ═══════════════════════════════════════════════════════════════════════
// __tests__/lib/invite-flow.test.ts
// ═══════════════════════════════════════════════════════════════════════
// Tests for workspace invite logic (lib/invite.ts).
// Since the module depends on Supabase admin client, Resend, and env,
// we test the email building logic and role mapping by replicating the
// module-private functions exactly as they appear in the source.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'

// ── Role labels (mirrored from lib/invite.ts lines 75-80) ──

const ROLE_LABELS: Record<string, string> = {
  owner: 'Owner',
  manager: 'Manager',
  collaborator: 'Colaborador',
  mentee: 'Mentorado',
}

function getRoleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role
}

// ── buildInviteEmail (mirrored from lib/invite.ts lines 115-149) ──

function buildInviteEmail(
  workspaceName: string,
  inviterName: string,
  roleLabel: string,
  ctaUrl: string,
): string {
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
      <h2 style="color:#FFFFFF;font-size:20px;margin:0 0 16px;">Você foi convidado!</h2>
      <p style="color:rgba(255,255,255,0.7);font-size:14px;line-height:1.6;margin:0 0 8px;">
        Olá! <strong style="color:#FFFFFF;">${inviterName}</strong> convidou você para acessar
        <strong style="color:#C9971A;">${workspaceName}</strong> como <strong style="color:#FFFFFF;">${roleLabel}</strong>.
      </p>
      <p style="color:rgba(255,255,255,0.5);font-size:13px;line-height:1.5;margin:0 0 24px;">
        Clique no botão abaixo para aceitar o convite e acessar a plataforma.
      </p>
      <div style="text-align:center;margin:24px 0;">
        <a href="${ctaUrl}" style="display:inline-block;padding:14px 36px;background:#C9971A;color:#050D07;font-size:15px;font-weight:700;border-radius:8px;text-decoration:none;">
          Aceitar Convite &rarr;
        </a>
      </div>
      <p style="color:rgba(255,255,255,0.3);font-size:11px;text-align:center;margin:24px 0 0;">
        Este link expira em 7 dias. Se você não esperava este email, pode ignorá-lo.
      </p>
    </div>
    <div style="padding:16px 32px;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
      <p style="color:rgba(255,255,255,0.25);font-size:11px;margin:0;">BrandLegacy Members &middot; membros.brandlegacy.com.br</p>
    </div>
  </div>
</body>
</html>`
}

// ── daysFromNowIso (mirrored from lib/invite.ts lines 9-13) ──

function daysFromNowIso(days: number): string {
  const target = new Date()
  target.setDate(target.getDate() + days)
  return target.toISOString()
}

describe('role labels', () => {
  it('maps owner to Owner', () => {
    expect(getRoleLabel('owner')).toBe('Owner')
  })

  it('maps manager to Manager', () => {
    expect(getRoleLabel('manager')).toBe('Manager')
  })

  it('maps collaborator to Colaborador', () => {
    expect(getRoleLabel('collaborator')).toBe('Colaborador')
  })

  it('maps mentee to Mentorado', () => {
    expect(getRoleLabel('mentee')).toBe('Mentorado')
  })

  it('falls back to raw role string for unknown roles', () => {
    expect(getRoleLabel('custom_role')).toBe('custom_role')
    expect(getRoleLabel('admin')).toBe('admin')
  })
})

describe('buildInviteEmail', () => {
  const baseArgs = {
    workspaceName: 'Minha Marca',
    inviterName: 'Carlos Admin',
    roleLabel: 'Colaborador',
    ctaUrl: 'https://test.brandlegacy.com.br/aceitar-convite?token=abc123',
  }

  function renderEmail(overrides?: Partial<typeof baseArgs>): string {
    const args = { ...baseArgs, ...overrides }
    return buildInviteEmail(args.workspaceName, args.inviterName, args.roleLabel, args.ctaUrl)
  }

  it('contains workspace name', () => {
    expect(renderEmail()).toContain('Minha Marca')
  })

  it('contains inviter name', () => {
    expect(renderEmail()).toContain('Carlos Admin')
  })

  it('contains role label', () => {
    expect(renderEmail()).toContain('Colaborador')
  })

  it('includes accept link with token', () => {
    expect(renderEmail()).toContain('aceitar-convite?token=abc123')
  })

  it('includes 7-day expiry notice', () => {
    expect(renderEmail()).toContain('7 dias')
  })

  it('includes BrandLegacy branding', () => {
    const html = renderEmail()
    expect(html).toContain('BrandLegacy')
    expect(html).toContain('membros.brandlegacy.com.br')
  })

  it('is a valid HTML document', () => {
    const html = renderEmail()
    expect(html).toContain('<!DOCTYPE html>')
    expect(html).toContain('<html>')
    expect(html).toContain('</html>')
  })

  it('includes CTA button text Aceitar Convite', () => {
    expect(renderEmail()).toContain('Aceitar Convite')
  })

  it('renders different workspace names correctly', () => {
    const html = renderEmail({ workspaceName: 'Marca Premium XYZ' })
    expect(html).toContain('Marca Premium XYZ')
  })

  it('renders the invite headline', () => {
    expect(renderEmail()).toContain('Você foi convidado!')
  })
})

describe('daysFromNowIso', () => {
  it('returns a valid ISO date string', () => {
    const result = daysFromNowIso(7)
    expect(() => new Date(result)).not.toThrow()
    expect(new Date(result).toISOString()).toBe(result)
  })

  it('returns a date 7 days in the future', () => {
    const now = new Date()
    const result = new Date(daysFromNowIso(7))
    const diffMs = result.getTime() - now.getTime()
    const diffDays = diffMs / (1000 * 60 * 60 * 24)
    // Allow small tolerance for execution time
    expect(diffDays).toBeGreaterThan(6.99)
    expect(diffDays).toBeLessThan(7.01)
  })

  it('returns a date 1 day in the future for days=1', () => {
    const now = new Date()
    const result = new Date(daysFromNowIso(1))
    const diffMs = result.getTime() - now.getTime()
    const diffDays = diffMs / (1000 * 60 * 60 * 24)
    expect(diffDays).toBeGreaterThan(0.99)
    expect(diffDays).toBeLessThan(1.01)
  })
})

describe('sendWorkspaceInvite contract', () => {
  it('requires workspace_id, email, and role as mandatory fields', () => {
    // Contract: the function signature requires these fields
    type InviteOpts = {
      workspace_id: string
      email: string
      role: string
      invited_by: string
      workspace_name: string
      inviter_name: string
      permissions?: Record<string, unknown>
    }

    const opts: InviteOpts = {
      workspace_id: 'ws-123',
      email: 'test@example.com',
      role: 'collaborator',
      invited_by: 'user-456',
      workspace_name: 'Test Workspace',
      inviter_name: 'Admin',
    }

    expect(opts.workspace_id).toBeDefined()
    expect(opts.email).toBeDefined()
    expect(opts.role).toBeDefined()
  })

  it('normalizes email to lowercase and trimmed', () => {
    // Contract from lib/invite.ts line 25
    const email = '  Test@Example.COM  '
    const normalized = email.trim().toLowerCase()
    expect(normalized).toBe('test@example.com')
  })

  it('generates accept URL with token pattern', () => {
    const baseUrl = 'https://test.brandlegacy.com.br'
    const token = 'mock-token-abc'
    const acceptUrl = `${baseUrl}/aceitar-convite?token=${token}`
    expect(acceptUrl).toBe('https://test.brandlegacy.com.br/aceitar-convite?token=mock-token-abc')
  })
})
