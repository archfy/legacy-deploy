'use client'

import { useSearchParams } from 'next/navigation'

/**
 * Displays a contextual error banner based on INT-* error codes in URL params.
 *
 * Expected URL format: /integracoes?error=INT-CONFIG-001&error_message=...
 *
 * Shows:
 *   - CONFIG errors: "Erro de configuração — contate o suporte com o código X"
 *   - PROVIDER errors: "Tente novamente" button
 *   - AUTH errors: "Reconecte a plataforma"
 *   - CRYPTO errors: "Contate o suporte"
 */
export default function IntegrationErrorBanner() {
  const searchParams = useSearchParams()
  const errorCode = searchParams.get('error')
  const errorMessage = searchParams.get('error_message')

  if (!errorCode) return null

  // Determine category from code format: INT-CATEGORY-NNN
  const isIntCode = errorCode.startsWith('INT-')
  const category = isIntCode ? errorCode.split('-')[1] : null

  // Determine retryable based on category
  const retryable = category === 'PROVIDER'
  const isConfig = category === 'CONFIG' || category === 'CRYPTO'
  const isAuth = category === 'AUTH'

  // Build action guidance
  let action: string
  let actionButton: { label: string; href: string } | null = null

  if (isConfig) {
    action = 'Este é um erro de infraestrutura. Nosso time já foi notificado.'
  } else if (retryable) {
    action = 'Isso pode ser temporário.'
    actionButton = { label: 'Tentar novamente', href: '/integracoes' }
  } else if (isAuth) {
    action = 'Sua conexão pode ter expirado.'
    actionButton = { label: 'Reconectar', href: '/integracoes' }
  } else {
    action = 'Tente novamente. Se o problema persistir, contate o suporte.'
  }

  const displayMessage = errorMessage
    ? decodeURIComponent(errorMessage)
    : isIntCode
      ? `Erro ao processar integração. Código: ${errorCode}`
      : 'Erro ao conectar integração.'

  return (
    <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 mb-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-red-400">
            {displayMessage}
          </p>
          <p className="text-xs text-red-400/70 mt-1">
            {action}
            {isIntCode && (
              <span className="ml-2 font-mono text-[10px] bg-red-500/10 px-1.5 py-0.5 rounded">
                {errorCode}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {actionButton && (
            <a
              href={actionButton.href}
              className="text-xs px-3 py-1.5 rounded-lg bg-red-500/20 text-red-300 hover:bg-red-500/30 transition-colors"
            >
              {actionButton.label}
            </a>
          )}
          <a
            href="/integracoes"
            className="text-xs text-red-400/60 hover:text-red-400 transition-colors"
          >
            Fechar
          </a>
        </div>
      </div>
    </div>
  )
}
