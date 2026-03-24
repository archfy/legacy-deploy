import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// ── Rate limiter (edge-compatible, in-memory) ──
// For production multi-instance, swap to @upstash/ratelimit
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

// Routes that require authentication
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

// Routes that should redirect to dashboard if already authenticated
const AUTH_ROUTES = ['/login', '/cadastro']

// Routes that are always public (no auth check needed)
const PUBLIC_PREFIXES = [
  '/aulas',
  '/forms',
  '/privacidade',
  '/_next',
  '/favicon',
]

function isPublicRoute(pathname: string): boolean {
  return PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))
}

function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Skip public routes and static assets
  if (
    pathname === '/' ||
    pathname.includes('.') // static files (images, fonts, etc.)
  ) {
    return NextResponse.next()
  }

  // ── Rate limit API routes ──
  if (pathname.startsWith('/api/')) {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      ?? request.headers.get('x-real-ip')
      ?? '127.0.0.1'

    // Webhooks get higher limit; sync routes get lower
    const isWebhook = pathname.includes('/webhook')
    const isSync = pathname.includes('/sync') || pathname.includes('/cron')
    const limit = isWebhook ? 120 : isSync ? 10 : 60
    const key = `${ip}:${isSync ? 'sync' : isWebhook ? 'wh' : 'api'}`

    if (!checkRateLimit(key, limit, 60_000)) {
      return NextResponse.json(
        { error: 'Too many requests' },
        {
          status: 429,
          headers: { 'Retry-After': '60' },
        },
      )
    }

    // ── Observer mode: validate session server-side, block mutations, emit audit ──
    const observerSessionId = request.cookies.get('observer_session_id')?.value
    const observerTargetWsId = request.cookies.get('observer_target_workspace_id')?.value
    if (observerSessionId && observerTargetWsId) {
      const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

      // Server-side session validation: lookup real actor_user_id from DB, not cookie
      let observerActorId = ''
      let observerViewProfile = 'owner'

      if (supabaseUrl && serviceKey) {
        try {
          const sessionRes = await fetch(
            `${supabaseUrl}/rest/v1/observer_sessions?id=eq.${observerSessionId}&revoked_at=is.null&expires_at=gt.${new Date().toISOString()}&select=root_owner_user_id,view_profile,target_workspace_id`,
            {
              headers: {
                'apikey': serviceKey,
                'Authorization': `Bearer ${serviceKey}`,
                'Accept': 'application/json',
              },
              signal: AbortSignal.timeout(3000),
            },
          )
          if (sessionRes.ok) {
            const sessions = await sessionRes.json() as { root_owner_user_id: string; view_profile: string; target_workspace_id: string }[]
            const session = sessions.find((s) => s.target_workspace_id === observerTargetWsId)
            if (session) {
              observerActorId = session.root_owner_user_id
              observerViewProfile = session.view_profile
            }
          }
        } catch {
          // Session lookup failed — degrade gracefully, skip audit but still enforce read-only
        }
      }

      const isObserverRoute = pathname.startsWith('/api/admin/observer/')
      const method = request.method.toUpperCase()
      const isWrite = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE'

      // Fire-and-forget audit log (only if actor was validated)
      if (supabaseUrl && serviceKey && observerActorId) {
        fetch(`${supabaseUrl}/rest/v1/observer_audit_log`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': serviceKey,
            'Authorization': `Bearer ${serviceKey}`,
            'Prefer': 'return=minimal',
          },
          body: JSON.stringify({
            session_id: observerSessionId,
            actor_user_id: observerActorId,
            target_workspace_id: observerTargetWsId,
            view_profile: observerViewProfile,
            route_accessed: pathname,
            http_method: method,
            mutation_blocked: isWrite && !isObserverRoute,
            reason: isWrite && !isObserverRoute ? 'observer_read_only_mode' : null,
          }),
        }).catch(() => {})
      }

      if (isWrite && !isObserverRoute) {
        return NextResponse.json(
          {
            error: 'observer_read_only_mode',
            message: 'Write operations are blocked in observer mode',
          },
          { status: 403 },
        )
      }
    }

    // API routes don't need Supabase session refresh — let them through
    return NextResponse.next()
  }

  // Skip other public routes
  if (isPublicRoute(pathname)) {
    return NextResponse.next()
  }

  // Create a response that we can modify (for cookie refresh)
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    // If Supabase is not configured, let the request through
    // (the page-level auth will handle the error)
    return supabaseResponse
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          // Set cookies on the request (for downstream server components)
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          // Also set on response (for browser)
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // IMPORTANT: Always call getUser() to refresh the session token
  // Do NOT use getSession() — it reads from storage without validation
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Protected route without auth → redirect to login
  if (isProtectedRoute(pathname) && !user) {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/login'
    loginUrl.searchParams.set('next', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Auth route with existing session → redirect to dashboard
  if (isAuthRoute(pathname) && user) {
    const dashUrl = request.nextUrl.clone()
    dashUrl.pathname = '/dashboard'
    return NextResponse.redirect(dashUrl)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico, sitemap.xml, robots.txt
     * - public assets (svg, png, jpg, etc.)
     */
    '/((?!_next/static|_next/image|favicon\\.ico|sitemap\\.xml|robots\\.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
