// ═══════════════════════════════════════════════════════════════════════
// __tests__/lib/auth-middleware.test.ts
// ═══════════════════════════════════════════════════════════════════════
// Tests for the middleware route classification logic (proxy.ts).
// Since proxy.ts helper functions (isProtectedRoute, isPublicRoute,
// isAuthRoute) are module-private, we replicate the exact logic and
// route arrays here to test the classification patterns.
// Also tests the in-memory rate limiter from proxy.ts.
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'

// ── Route arrays (mirrored from proxy.ts) ──

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/academy',
  '/entregas',
  '/performance',
  '/metricas',
  '/ferramentas',
  '/integracoes',
  '/marketplaces',
  '/workspace',
  '/team',
  '/admin',
  '/interno',
  '/modulos',
  '/agenda',
  '/masterclasses',
  '/social',
  '/creators',
  '/pipeline',
  '/ads-monitorados',
]

const AUTH_ROUTES = ['/login', '/cadastro']

const PUBLIC_PREFIXES = [
  '/aulas',
  '/forms',
  '/privacidade',
  '/_next',
  '/favicon',
]

// ── Helper functions (same logic as proxy.ts) ──

function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

function isPublicRoute(pathname: string): boolean {
  return PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))
}

function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

// ── Rate limiter (same logic as proxy.ts edge rate limiter) ──

const rateLimitMap = new Map<string, { count: number; resetAt: number }>()

function checkRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  const entry = rateLimitMap.get(key)

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs })
    return true
  }

  entry.count++
  return entry.count <= limit
}

describe('middleware route classification', () => {
  describe('PROTECTED_PREFIXES', () => {
    it('contains /dashboard', () => {
      expect(PROTECTED_PREFIXES).toContain('/dashboard')
    })

    it('contains /admin', () => {
      expect(PROTECTED_PREFIXES).toContain('/admin')
    })

    it('contains /team', () => {
      expect(PROTECTED_PREFIXES).toContain('/team')
    })

    it('contains /integracoes', () => {
      expect(PROTECTED_PREFIXES).toContain('/integracoes')
    })

    it('contains /pipeline', () => {
      expect(PROTECTED_PREFIXES).toContain('/pipeline')
    })

    it('has 19 protected prefixes matching proxy.ts', () => {
      expect(PROTECTED_PREFIXES).toHaveLength(19)
    })
  })

  describe('isProtectedRoute', () => {
    it('returns true for exact /dashboard', () => {
      expect(isProtectedRoute('/dashboard')).toBe(true)
    })

    it('returns true for /dashboard/something', () => {
      expect(isProtectedRoute('/dashboard/settings')).toBe(true)
    })

    it('returns true for /admin/users', () => {
      expect(isProtectedRoute('/admin/users')).toBe(true)
    })

    it('returns false for /login', () => {
      expect(isProtectedRoute('/login')).toBe(false)
    })

    it('returns false for /aulas/anything', () => {
      expect(isProtectedRoute('/aulas/lesson-1')).toBe(false)
    })

    it('returns false for root path', () => {
      expect(isProtectedRoute('/')).toBe(false)
    })

    it('returns false for /dashboardx (no slash after prefix)', () => {
      // proxy.ts checks pathname === p || pathname.startsWith(p + '/')
      // so /dashboardx should NOT match /dashboard
      expect(isProtectedRoute('/dashboardx')).toBe(false)
    })
  })

  describe('isPublicRoute', () => {
    it('returns true for /aulas/anything', () => {
      expect(isPublicRoute('/aulas/lesson-1')).toBe(true)
    })

    it('returns true for /forms/anything', () => {
      expect(isPublicRoute('/forms/contact')).toBe(true)
    })

    it('returns true for /privacidade', () => {
      expect(isPublicRoute('/privacidade')).toBe(true)
    })

    it('returns true for /_next/static', () => {
      expect(isPublicRoute('/_next/static/chunk.js')).toBe(true)
    })

    it('returns false for /dashboard', () => {
      expect(isPublicRoute('/dashboard')).toBe(false)
    })

    it('returns false for /login', () => {
      expect(isPublicRoute('/login')).toBe(false)
    })
  })

  describe('isAuthRoute', () => {
    it('returns true for /login', () => {
      expect(isAuthRoute('/login')).toBe(true)
    })

    it('returns true for /cadastro', () => {
      expect(isAuthRoute('/cadastro')).toBe(true)
    })

    it('returns true for /login/callback', () => {
      expect(isAuthRoute('/login/callback')).toBe(true)
    })

    it('returns false for /dashboard', () => {
      expect(isAuthRoute('/dashboard')).toBe(false)
    })

    it('returns false for /aulas', () => {
      expect(isAuthRoute('/aulas')).toBe(false)
    })
  })
})

describe('middleware rate limiter', () => {
  it('allows the first request', () => {
    const key = 'test-first-' + Date.now()
    expect(checkRateLimit(key, 5, 60_000)).toBe(true)
  })

  it('allows requests within the limit', () => {
    const key = 'test-within-' + Date.now()
    for (let i = 0; i < 5; i++) {
      expect(checkRateLimit(key, 5, 60_000)).toBe(true)
    }
  })

  it('blocks requests after limit is exceeded', () => {
    const key = 'test-exceed-' + Date.now()
    // Use up the limit
    for (let i = 0; i < 5; i++) {
      checkRateLimit(key, 5, 60_000)
    }
    // Next request should be blocked
    expect(checkRateLimit(key, 5, 60_000)).toBe(false)
  })

  it('resets after the window expires', () => {
    const key = 'test-reset-' + Date.now()
    // Set a very short window (1ms)
    checkRateLimit(key, 1, 1)

    // Force the entry to be expired by manipulating the map
    const entry = rateLimitMap.get(key)
    if (entry) {
      entry.resetAt = Date.now() - 1
    }

    // Should allow again after window reset
    expect(checkRateLimit(key, 1, 60_000)).toBe(true)
  })

  it('tracks different keys independently', () => {
    const keyA = 'test-keyA-' + Date.now()
    const keyB = 'test-keyB-' + Date.now()

    // Exhaust limit for keyA
    checkRateLimit(keyA, 1, 60_000)
    checkRateLimit(keyA, 1, 60_000)

    // keyB should still be allowed
    expect(checkRateLimit(keyB, 1, 60_000)).toBe(true)
  })
})
