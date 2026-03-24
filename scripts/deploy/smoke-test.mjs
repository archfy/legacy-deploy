#!/usr/bin/env node

/**
 * smoke-test.mjs — Post-deploy smoke tests
 *
 * Verifica que o app está respondendo corretamente após deploy.
 * Uso: node scripts/deploy/smoke-test.mjs [BASE_URL]
 *
 * Se BASE_URL não fornecido, usa NEXT_PUBLIC_APP_URL ou localhost:3000
 */

const BASE_URL = process.argv[2]
  || process.env.NEXT_PUBLIC_APP_URL
  || 'http://localhost:3000'

const checks = [
  { name: 'Login page loads', path: '/login', expect: 200 },
  { name: 'API health (cron secret required)', path: '/api/cron/sync-metrics', expect: 401 },
  { name: 'Public privacy page', path: '/privacidade', expect: 200 },
  { name: 'Auth redirect (unauthenticated)', path: '/dashboard', expect: 307 },
  { name: '404 for unknown route', path: '/this-does-not-exist-xyz', expect: 404 },
]

async function runChecks() {
  console.log(`\n🔍 Smoke testing: ${BASE_URL}\n`)

  let passed = 0
  let failed = 0
  const results = []

  for (const check of checks) {
    const url = `${BASE_URL}${check.path}`
    try {
      const res = await fetch(url, {
        redirect: 'manual',
        headers: { 'User-Agent': 'BrandLegacy-SmokeTest/1.0' },
      })

      const status = res.status
      const ok = status === check.expect
        || (check.expect === 307 && [301, 302, 303, 307, 308].includes(status))

      if (ok) {
        passed++
        results.push({ ...check, status, result: '✓ PASS' })
      } else {
        failed++
        results.push({ ...check, status, result: `✗ FAIL (got ${status}, expected ${check.expect})` })
      }
    } catch (error) {
      failed++
      results.push({ ...check, status: 'ERR', result: `✗ FAIL (${error.message})` })
    }
  }

  // Report
  console.log('─'.repeat(70))
  for (const r of results) {
    console.log(`  ${r.result.padEnd(30)} ${r.name} (${r.path})`)
  }
  console.log('─'.repeat(70))
  console.log(`\n  Total: ${passed} passed, ${failed} failed out of ${checks.length}\n`)

  if (failed > 0) {
    console.error('❌ Smoke tests FAILED — deploy may be broken.\n')
    process.exit(1)
  } else {
    console.log('✅ All smoke tests passed.\n')
    process.exit(0)
  }
}

runChecks()
