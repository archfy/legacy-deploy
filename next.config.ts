import path from "path";
import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  reactCompiler: true,
  output: 'standalone',
  turbopack: {
    root: path.resolve(__dirname),
  },
  async redirects() {
    return [
      {
        source: '/ferramentas/planejamento-financeiro',
        destination: '/ferramentas/forecast',
        permanent: true,
      },
      {
        source: '/ferramentas/planejamento-financeiro/:path*',
        destination: '/ferramentas/forecast/:path*',
        permanent: true,
      },
    ]
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
        ],
      },
    ]
  },
};

export default withSentryConfig(nextConfig, {
  // Sentry org/project — set via env or Sentry wizard
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,

  // Suppress source map upload warnings when DSN is not set
  silent: !process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Upload source maps for better stack traces in production
  widenClientFileUpload: true,

  // Disable Sentry telemetry
  telemetry: false,

  // Automatically tree-shake Sentry logger in production
  disableLogger: true,
});
