'use client'

import * as Sentry from '@sentry/nextjs'
import { useEffect } from 'react'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, background: '#0A0F0B', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{
          minHeight: '100vh', display: 'flex', alignItems: 'center',
          justifyContent: 'center', padding: '1rem',
        }}>
          <div style={{
            maxWidth: '400px', width: '100%', textAlign: 'center',
            background: '#0F1911', border: '1px solid #1F3D25',
            borderRadius: '16px', padding: '32px',
          }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>⚠️</div>
            <h2 style={{ color: '#F8FAF8', fontSize: '20px', fontWeight: 600, margin: '0 0 8px' }}>
              Erro crítico
            </h2>
            <p style={{ color: '#a0aaa2', fontSize: '14px', margin: '0 0 24px' }}>
              Ocorreu um erro inesperado no sistema.
            </p>
            {error.digest && (
              <p style={{ color: '#5a6b5e', fontSize: '12px', fontFamily: 'monospace', margin: '0 0 16px' }}>
                Ref: {error.digest}
              </p>
            )}
            <button
              onClick={reset}
              style={{
                padding: '10px 24px', borderRadius: '8px', fontWeight: 500,
                fontSize: '14px', background: '#ECA206', color: '#0A0F0B',
                border: 'none', cursor: 'pointer',
              }}
            >
              Tentar novamente
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
