'use client'

import * as Sentry from '@sentry/nextjs'
import { useEffect } from 'react'

export default function StudentError({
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
    <div className="max-w-lg mx-auto px-4 py-16 text-center">
      <div className="bg-bg-card border border-border rounded-2xl p-8">
        <div className="text-4xl mb-4">⚠️</div>
        <h2 className="text-lg font-semibold text-text-primary mb-2">
          Erro ao carregar a página
        </h2>
        <p className="text-text-secondary text-sm mb-6">
          Ocorreu um problema nesta seção. Seus dados estão seguros.
        </p>
        {error.digest && (
          <p className="text-text-muted text-xs mb-4 font-mono">
            Ref: {error.digest}
          </p>
        )}
        <div className="flex gap-3 justify-center">
          <button
            onClick={reset}
            className="
              px-5 py-2.5 rounded-lg font-medium text-sm
              bg-brand-gold hover:bg-brand-gold-light
              text-bg-base transition-colors
            "
          >
            Tentar novamente
          </button>
          <a
            href="/dashboard"
            className="
              px-5 py-2.5 rounded-lg font-medium text-sm
              border border-border text-text-secondary
              hover:bg-bg-hover hover:text-text-primary
              transition-colors
            "
          >
            Voltar ao Dashboard
          </a>
        </div>
      </div>
    </div>
  )
}
