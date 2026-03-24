#!/usr/bin/env node

/**
 * deploy-docker.mjs — Deploy via Docker (self-hosted)
 *
 * Build standalone + Docker image + docker compose up.
 * Uso: node scripts/deploy/deploy-docker.mjs [--skip-ci] [--skip-smoke]
 */

import { spawnSync } from 'node:child_process'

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
  console.log('  BrandLegacy → Docker Deploy')
  console.log('═══════════════════════════════════════\n')

  // CI
  if (!skipCI) {
    console.log('▶ Running CI pipeline...')
    run('node', ['scripts/ci/ci-pipeline.mjs'])
    console.log('✓ CI passed\n')
  }

  // Build Next.js
  console.log('▶ Building Next.js standalone...')
  run('npm', ['run', 'build'])
  console.log('✓ Build completed\n')

  // Docker build
  console.log('▶ Building Docker image...')
  run('docker', ['build', '-t', 'brandlegacy-members:latest', '.'])
  console.log('✓ Docker image built\n')

  // Docker compose up
  console.log('▶ Starting container...')
  run('docker', ['compose', 'up', '-d'])
  console.log('✓ Container started\n')

  // Wait for health check
  console.log('▶ Waiting for health check...')
  let healthy = false
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 3000))
    const result = spawnSync('docker', ['compose', 'ps', '--format', 'json'], {
      cwd: rootDir, capture: true, encoding: 'utf8'
    })
    if (result.stdout?.includes('healthy') || result.stdout?.includes('running')) {
      healthy = true
      break
    }
    process.stdout.write('.')
  }
  console.log('')

  if (!healthy) {
    console.error('❌ Container did not become healthy within 60s')
    console.log('Logs:')
    run('docker', ['compose', 'logs', '--tail=50'])
    process.exit(1)
  }
  console.log('✓ Container healthy\n')

  // Smoke test
  if (!skipSmoke) {
    console.log('▶ Running smoke tests...')
    run('node', ['scripts/deploy/smoke-test.mjs', 'http://localhost:3000'])
  }

  console.log('\n✅ Docker deploy SUCCESS\n')
}

main().catch((err) => {
  console.error(`\n❌ Deploy FAILED: ${err.message}\n`)
  process.exit(1)
})
