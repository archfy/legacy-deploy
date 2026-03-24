// ============================================================
// Security utilities — input sanitization and validation
// ============================================================

/**
 * Validate that a string is strictly YYYY-MM-DD format.
 * Prevents injection in date fields interpolated into queries (GAQL, etc.)
 */
export function isValidDateString(d: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(d)
}

/**
 * Assert date string is valid, throw if not.
 * Use before interpolating dates into any query string.
 */
export function assertDateString(d: string, label: string): void {
  if (!isValidDateString(d)) {
    throw new Error(`Invalid date format for ${label}: expected YYYY-MM-DD, got "${d}"`)
  }
}

/**
 * Validate and sanitize a Shopify domain.
 * Must end in .myshopify.com and not be an IP or internal address.
 */
export function validateShopifyDomain(raw: string): { valid: true; domain: string } | { valid: false; error: string } {
  const stripped = raw.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase().trim()
  const domain = stripped.endsWith('.myshopify.com') ? stripped : `${stripped}.myshopify.com`

  if (!domain.endsWith('.myshopify.com')) {
    return { valid: false, error: 'Domain must be a .myshopify.com address' }
  }

  // Block SSRF vectors
  if (
    /^\d{1,3}(\.\d{1,3}){3}/.test(domain) ||
    /^(localhost|127\.|10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|169\.254\.|0\.)/.test(domain) ||
    domain.includes('..') ||
    domain.includes('@') ||
    /[\s\\]/.test(domain)
  ) {
    return { valid: false, error: 'Invalid domain' }
  }

  return { valid: true, domain }
}

/**
 * Escape special characters for PostgREST filter strings.
 * Prevents filter injection in .or(), .ilike(), etc.
 */
export function escapePostgrestFilter(input: string, maxLength = 200): string {
  return input.replace(/[\\%_.*,()]/g, '\\$&').slice(0, maxLength)
}

/**
 * Sanitize error messages for API responses.
 * In production, strip detailed Supabase/database errors.
 * In development, pass through for debugging.
 */
export function safeErrorMessage(error: unknown, fallback = 'Erro interno'): string {
  if (process.env.NODE_ENV === 'development') {
    if (error instanceof Error) return error.message
    return String(error)
  }
  // In production, log the real error but return generic message
  // (Sentry captures the full error via error boundaries)
  return fallback
}
