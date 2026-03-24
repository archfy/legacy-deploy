#!/usr/bin/env node

/**
 * ci-pipeline.mjs — Pipeline completo de CI
 *
 * Roda typecheck → lint → test → build em sequência.
 * Falha rápido no primeiro erro.
 *
 * Uso: node scripts/ci/ci-pipeline.mjs
 */

import { spawnSync } from 'node:child_process'

const steps = [
  { name: 'TypeCheck', cmd: 'npm', args: ['run', 'typecheck'] },
  { name: 'Lint', cmd: 'npm', args: ['run', 'lint'] },
  { name: 'Tests', cmd: 'npm', args: ['test', '--', '--reporter=verbose'] },
  { name: 'Build', cmd: 'npm', args: ['run', 'build'] },
]

console.log('\n═══════════════════════════════════════')
console.log('  BrandLegacy CI Pipeline')
console.log('═══════════════════════════════════════\n')

const timings = []
let allPassed = true

for (const step of steps) {
  const start = Date.now()
  console.log(`\n▶ ${step.name}...`)
  console.log('─'.repeat(50))

  const result = spawnSync(step.cmd, step.args, {
    cwd: process.cwd(),
    stdio: 'inherit',
    encoding: 'utf8',
    env: { ...process.env, CI: 'true', NODE_ENV: 'test' },
  })

  const elapsed = ((Date.now() - start) / 1000).toFixed(1)
  const ok = result.status === 0

  timings.push({ name: step.name, elapsed, ok })

  if (!ok) {
    allPassed = false
    console.error(`\n❌ ${step.name} FAILED (${elapsed}s)`)
    break
  } else {
    console.log(`✓ ${step.name} passed (${elapsed}s)`)
  }
}

// Summary
console.log('\n═══════════════════════════════════════')
console.log('  Summary')
console.log('═══════════════════════════════════════')
for (const t of timings) {
  const icon = t.ok ? '✓' : '✗'
  console.log(`  ${icon} ${t.name.padEnd(15)} ${t.elapsed}s`)
}
const totalTime = timings.reduce((sum, t) => sum + parseFloat(t.elapsed), 0).toFixed(1)
console.log(`\n  Total: ${totalTime}s`)

if (allPassed) {
  console.log('\n✅ CI Pipeline PASSED — ready to deploy.\n')
  process.exit(0)
} else {
  console.error('\n❌ CI Pipeline FAILED — fix errors above.\n')
  process.exit(1)
}
