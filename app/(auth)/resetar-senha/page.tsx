'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'

export default function ResetarSenhaPage() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [sessionReady, setSessionReady] = useState(false)
  const [sessionError, setSessionError] = useState(false)

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )

  useEffect(() => {
    const hash = window.location.hash.substring(1)
    if (!hash) {
      setSessionError(true)
      return
    }

    const params = new URLSearchParams(hash)
    const accessToken = params.get('access_token')
    const refreshToken = params.get('refresh_token')

    if (!accessToken || !refreshToken) {
      setSessionError(true)
      return
    }

    supabase.auth
      .setSession({ access_token: accessToken, refresh_token: refreshToken })
      .then(({ error: sessionErr }) => {
        if (sessionErr) {
          setSessionError(true)
          return
        }
        setSessionReady(true)
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres.')
      return
    }

    if (password !== confirmPassword) {
      setError('As senhas não coincidem.')
      return
    }

    setLoading(true)

    const { error: updateError } = await supabase.auth.updateUser({
      password,
    })

    if (updateError) {
      setError(updateError.message)
      setLoading(false)
      return
    }

    setSuccess(true)
    setLoading(false)

    setTimeout(() => {
      router.push('/login')
    }, 2000)
  }

  if (sessionError) {
    return (
      <div className="bg-bg-card border border-border rounded-2xl p-8 shadow-2xl animate-fade-in">
        <div className="text-center space-y-3 py-4">
          <p className="text-text-primary font-medium">Link inválido ou expirado</p>
          <p className="text-text-secondary text-sm">
            O link de recuperação pode ter expirado. Solicite um novo link.
          </p>
          <Link
            href="/esqueci-senha"
            className="text-brand-gold text-sm hover:underline mt-2 inline-block"
          >
            Solicitar novo link
          </Link>
        </div>
      </div>
    )
  }

  if (!sessionReady) {
    return (
      <div className="bg-bg-card border border-border rounded-2xl p-8 shadow-2xl animate-fade-in">
        <div className="text-center py-4">
          <p className="text-text-secondary text-sm">Verificando link de recuperação...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-bg-card border border-border rounded-2xl p-8 shadow-2xl animate-fade-in">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-text-primary">Redefinir senha</h2>
        <p className="text-text-secondary text-sm mt-1">
          Escolha uma nova senha para sua conta
        </p>
      </div>

      {success ? (
        <div className="text-center space-y-3 py-4">
          <div className="text-4xl">&#9989;</div>
          <p className="text-text-primary font-medium">Senha redefinida com sucesso!</p>
          <p className="text-text-secondary text-sm">
            Redirecionando para o login...
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-text-secondary mb-1.5">
              Nova senha
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Mínimo 8 caracteres"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="
                w-full px-4 py-2.5 rounded-lg
                bg-bg-surface border border-border
                text-text-primary placeholder:text-text-muted
                focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold
                transition-colors text-sm
              "
            />
          </div>

          <div>
            <label htmlFor="confirm-password" className="block text-sm font-medium text-text-secondary mb-1.5">
              Confirmar nova senha
            </label>
            <input
              id="confirm-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Repita a senha"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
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
            {loading ? 'Redefinindo...' : 'Redefinir senha'}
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
