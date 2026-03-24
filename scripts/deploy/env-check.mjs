#!/usr/bin/env node

/**
 * env-check.mjs — Valida env vars antes do deploy
 *
 * Verifica que todas as variáveis obrigatórias estão presentes
 * e as opcionais estão documentadas.
 *
 * Uso: node scripts/deploy/env-check.mjs [--file .env.local]
 */

import fs from 'node:fs'
import path from 'node:path'

const envFile = process.argv.includes('--file')
  ? process.argv[process.argv.indexOf('--file') + 1]
  : '.env.local'

const REQUIRED = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'NEXT_PUBLIC_APP_URL',
  'CRON_SECRET',
]

const OPTIONAL = [
  'ANTHROPIC_API_KEY',
  'RESEND_API_KEY',
  'FACEBOOK_APP_ID',
  'FACEBOOK_APP_SECRET',
  'GOOGLE_ADS_CLIENT_ID',
  'GOOGLE_ADS_CLIENT_SECRET',
  'GOOGLE_ADS_DEVELOPER_TOKEN',
  'GOOGLE_ADS_MCC_ID',
  'GOOGLE_SERVICE_ACCOUNT_EMAIL',
  'GOOGLE_PRIVATE_KEY',
  'GOOGLE_SHEETS_ID',
  'YAMPI_TOKEN',
  'YAMPI_SECRET_KEY',
  'YAMPI_WEBHOOK_SECRET',
  'MERCADOLIVRE_CLIENT_ID',
  'MERCADOLIVRE_CLIENT_SECRET',
  'MERCADOLIVRE_REDIRECT_URI',
  'ML_WEBHOOK_SECRET',
  'TIKTOK_CLIENT_KEY',
  'TIKTOK_CLIENT_SECRET',
  'NEXT_PUBLIC_SENTRY_DSN',
  'SENTRY_ORG',
  'SENTRY_PROJECT',
  'SENTRY_AUTH_TOKEN',
  'SUPER_ADMIN_EMAIL',
  'TOKEN_ENCRYPTION_KEY',
  'UPSTASH_REDIS_REST_URL',
  'UPSTASH_REDIS_REST_TOKEN',
]

function parseEnv(content) {
  const env = {}
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const idx = trimmed.indexOf('=')
    if (idx === -1) continue
    const key = trimmed.slice(0, idx).trim()
    const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '')
    if (val) env[key] = val
  }
  return env
}

console.log(`\n🔍 Checking env: ${envFile}\n`)

if (!fs.existsSync(envFile)) {
  console.error(`❌ File not found: ${envFile}`)
  console.log('   Run: cp .env.example .env.local')
  process.exit(1)
}

const env = parseEnv(fs.readFileSync(envFile, 'utf8'))

let hasError = false

console.log('Required variables:')
for (const key of REQUIRED) {
  if (env[key] && !env[key].includes('GENERATED_BY')) {
    console.log(`  ✓ ${key}`)
  } else {
    console.log(`  ✗ ${key} — MISSING or placeholder`)
    hasError = true
  }
}

console.log('\nOptional variables:')
let optionalSet = 0
for (const key of OPTIONAL) {
  if (env[key]) {
    console.log(`  ✓ ${key}`)
    optionalSet++
  } else {
    console.log(`  ○ ${key}`)
  }
}

console.log(`\nSummary:`)
console.log(`  Required: ${REQUIRED.length - (hasError ? 1 : 0)}/${REQUIRED.length}`)
console.log(`  Optional: ${optionalSet}/${OPTIONAL.length}`)

if (hasError) {
  console.error('\n❌ Required env vars missing. Fix before deploy.\n')
  process.exit(1)
} else {
  console.log('\n✅ All required env vars present.\n')
}
