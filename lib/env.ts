import { z } from 'zod'

// ============================================================
// Environment variable validation
//
// Validates ALL env vars the app uses at startup.
// Required vars crash the process if missing (fail-fast).
// Optional vars are typed as string | undefined.
//
// Usage:
//   import { env } from '@/lib/env'
//   env.SUPABASE_URL  // string (guaranteed)
//   env.RESEND_API_KEY // string | undefined
// ============================================================

const serverSchema = z.object({
  // ── Required: Supabase core ──
  NEXT_PUBLIC_SUPABASE_URL: z.string().url('NEXT_PUBLIC_SUPABASE_URL must be a valid URL'),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, 'NEXT_PUBLIC_SUPABASE_ANON_KEY is required'),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, 'SUPABASE_SERVICE_ROLE_KEY is required'),

  // ── Required: App ──
  NEXT_PUBLIC_APP_URL: z.string().url('NEXT_PUBLIC_APP_URL must be a valid URL'),
  CRON_SECRET: z.string().min(1, 'CRON_SECRET is required'),

  // ── Optional: Supabase override ──
  SUPABASE_URL: z.string().url().optional(),

  // ── Optional: AI / Emails ──
  ANTHROPIC_API_KEY: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),

  // ── Optional: Meta Ads ──
  FACEBOOK_APP_ID: z.string().optional(),
  FACEBOOK_APP_SECRET: z.string().optional(),

  // ── Optional: Google Ads / GA4 / Sheets ──
  GOOGLE_ADS_CLIENT_ID: z.string().optional(),
  GOOGLE_ADS_CLIENT_SECRET: z.string().optional(),
  GOOGLE_ADS_DEVELOPER_TOKEN: z.string().optional(),
  GOOGLE_ADS_MCC_ID: z.string().optional(),
  GOOGLE_SERVICE_ACCOUNT_EMAIL: z.string().email().optional(),
  GOOGLE_PRIVATE_KEY: z.string().optional(),
  GOOGLE_SHEETS_ID: z.string().optional(),

  // ── Optional: Yampi ──
  YAMPI_TOKEN: z.string().optional(),
  YAMPI_SECRET_KEY: z.string().optional(),
  YAMPI_WEBHOOK_SECRET: z.string().optional(),

  // ── Optional: Mercado Livre ──
  MERCADOLIVRE_CLIENT_ID: z.string().optional(),
  MERCADOLIVRE_CLIENT_SECRET: z.string().optional(),
  MERCADOLIVRE_REDIRECT_URI: z.string().url().optional(),
  ML_WEBHOOK_SECRET: z.string().optional(),

  // ── Optional: TikTok ──
  TIKTOK_CLIENT_KEY: z.string().optional(),
  TIKTOK_CLIENT_SECRET: z.string().optional(),

  // ── Optional: Base URL override ──
  NEXT_PUBLIC_BASE_URL: z.string().url().optional(),

  // ── Optional: Sentry ──
  NEXT_PUBLIC_SENTRY_DSN: z.string().url().optional(),
  SENTRY_ORG: z.string().optional(),
  SENTRY_PROJECT: z.string().optional(),
  SENTRY_AUTH_TOKEN: z.string().optional(),

  // ── Security: Super Admin (env-based, no hardcoded email) ──
  SUPER_ADMIN_EMAIL: z.string().email().optional(),

  // ── Security: Token encryption (AES-256-GCM, opt-in) ──
  TOKEN_ENCRYPTION_KEY: z.string().min(32).optional(),

  // ── Optional: Upstash Redis (rate limiting + auth cache) ──
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
})

export type Env = z.infer<typeof serverSchema>

function validateEnv(): Env {
  // Skip validation during Next.js build phase, CI, tests, and client-side
  // (server-only vars like SUPABASE_SERVICE_ROLE_KEY are never available in the browser)
  const isBuild = process.env.NEXT_PHASE === 'phase-production-build'
  const isCI = process.env.CI === 'true'
  const isTest = process.env.NODE_ENV === 'test'
  const isClient = typeof window !== 'undefined'

  if (isBuild || isCI || isTest || isClient) {
    // Return raw env without validation — build/client doesn't have all vars
    return process.env as unknown as Env
  }

  const parsed = serverSchema.safeParse(process.env)

  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    const formatted = Object.entries(errors)
      .map(([key, msgs]) => `  ${key}: ${msgs?.join(', ')}`)
      .join('\n')

    console.error(
      '\n❌ Invalid environment variables:\n' +
      formatted +
      '\n\nCheck your .env.local against .env.example\n'
    )

    // In development, throw to make it very visible
    // In production, throw too — better to crash than run with broken config
    throw new Error('Missing or invalid environment variables. See console output above.')
  }

  return parsed.data
}

// Validate once on import — subsequent imports reuse the cached module
export const env = validateEnv()
