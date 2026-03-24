#!/usr/bin/env node

/**
 * deploy-vercel.mjs — Deploy autônomo para Vercel
 *
 * Executa CI pipeline completo + deploy + smoke test.
 * Uso: node scripts/deploy/deploy-vercel.mjs [--skip-ci] [--skip-smoke]
 *
 * Flags:
 *   --skip-ci     Pula typecheck/lint/test (usar apenas em emergência)
 *   --skip-smoke  Pula smoke test pós-deploy
 */

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const skipCI = args.includes('--skip-ci')
const skipSmoke = args.includes('--skip-smoke')
const rootDir = process.cwd()

function run(bin, runArgs, options = {}) {
  const result = spawnSync(bin, runArgs, {
    cwd: rootDir,
    stdio: options.capture ? ['inherit', 'pipe', 'pipe'] : 'inherit',
    encoding: 'utf8',
    env: { ...process.env, ...options.env },
  })

  if (result.status !== 0 && !options.allowFailure) {
    throw new Error(
      result.stderr?.trim() || result.stdout?.trim() || `${bin} ${runArgs.join(' ')} failed`
    )
  }

  return result.stdout?.trim() ?? ''
}

async function main() {
  console.log('\n═══════════════════════════════════════')
  console.log('  BrandLegacy → Vercel Deploy')
  console.log('═══════════════════════════════════════\n')

  // Pre-flight
  console.log('▶ Pre-flight checks...')

  // Git clean?
  const dirty = run('git', ['status', '--porcelain'], { capture: true })
  if (dirty) {
    console.warn('⚠ Working directory not clean. Proceeding anyway.\n')
    console.warn(dirty)
  }

  // Branch
  const branch = run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { capture: true })
  const commit = run('git', ['rev-parse', '--short', 'HEAD'], { capture: true })
  console.log(`  Branch: ${branch}`)
  console.log(`  Commit: ${commit}`)

  // CI Pipeline
  if (!skipCI) {
    console.log('\n▶ Running CI pipeline...')
    run('node', ['scripts/ci/ci-pipeline.mjs'])
    console.log('✓ CI passed\n')
  } else {
    console.warn('\n⚠ CI pipeline SKIPPED (--skip-ci)\n')
  }

  // Deploy
  console.log('▶ Deploying to Vercel...')

  // Check if vercel CLI is available
  try {
    run('npx', ['vercel', '--version'], { capture: true })
  } catch {
    console.error('❌ Vercel CLI not found. Install with: npm i -g vercel')
    process.exit(1)
  }

  run('npx', ['vercel', '--prod', '--yes'])
  console.log('✓ Deploy completed\n')

  // Smoke test
  if (!skipSmoke) {
    console.log('▶ Running smoke tests...')
    // Wait a bit for deploy to propagate
    console.log('  Waiting 15s for deploy propagation...')
    await new Promise(r => setTimeout(r, 15000))
    run('node', ['scripts/deploy/smoke-test.mjs'])
  } else {
    console.warn('⚠ Smoke tests SKIPPED (--skip-smoke)\n')
  }

  // Report
  console.log('\n═══════════════════════════════════════')
  console.log('  Deploy Report')
  console.log('═══════════════════════════════════════')
  console.log(`  Branch:     ${branch}`)
  console.log(`  Commit:     ${commit}`)
  console.log(`  Target:     Vercel (production)`)
  console.log(`  CI:         ${skipCI ? 'SKIPPED' : 'PASSED'}`)
  console.log(`  Smoke:      ${skipSmoke ? 'SKIPPED' : 'PASSED'}`)
  console.log(`  Status:     ✅ SUCCESS`)
  console.log('═══════════════════════════════════════\n')
}

main().catch((err) => {
  console.error(`\n❌ Deploy FAILED: ${err.message}\n`)
  process.exit(1)
})
