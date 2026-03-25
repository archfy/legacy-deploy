'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createBrowserClient } from '@supabase/ssr'

export default function EsqueciSenhaPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setError(null)
    setLoading(true)

    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )

    const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo: `${baseUrl}/resetar-senha` },
    )

    if (resetError) {
      setError(resetError.message)
      setLoading(false)
      return
    }

    setSent(true)
    setLoading(false)
  }

  return (
    <div className="bg-bg-card border border-border rounded-2xl p-8 shadow-2xl animate-fade-in">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-text-primary">Recuperar senha</h2>
        <p className="text-text-secondary text-sm mt-1">
          Informe seu email para receber o link de recuperação
        </p>
      </div>

      {sent ? (
        <div className="text-center space-y-3 py-4">
          <div className="text-4xl">&#9993;&#65039;</div>
          <p className="text-text-primary font-medium">Link enviado!</p>
          <p className="text-text-secondary text-sm">
            Enviamos um link de recuperação para{' '}
            <strong className="text-brand-gold">{email}</strong>.
            <br />
            Verifique seu email.
          </p>
          <Link
            href="/login"
            className="text-brand-gold text-sm hover:underline mt-2 inline-block"
          >
            Voltar ao login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-text-secondary mb-1.5">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="seu@email.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="
                w-full px-4 py-2.5 rounded-lg
                bg-bg-surface border border-border
                text-text-primary placeholder:text-text-muted
                focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold
                transition-colors text-sm
              "
            />
          </div>

          {error && (
            <div className="bg-error/10 border border-error/20 rounded-lg px-4 py-3">
              <p className="text-error text-sm">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="
              w-full py-2.5 px-4 rounded-lg font-medium text-sm
              bg-brand-gold hover:bg-brand-gold-light
              text-bg-base
              transition-colors
              disabled:opacity-60 disabled:cursor-not-allowed
            "
          >
            {loading ? 'Enviando...' : 'Enviar link de recuperação'}
          </button>

          <Link
            href="/login"
            className="block w-full text-center text-text-muted text-sm hover:text-text-secondary transition-colors"
          >
            Voltar ao login
          </Link>
        </form>
      )}
    </div>
  )
}
