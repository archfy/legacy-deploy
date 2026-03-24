import Link from 'next/link'
import Image from 'next/image'

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-base px-4">
      <div
        className="fixed inset-0 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse 60% 50% at 50% -10%, rgba(236,162,6,0.08) 0%, transparent 70%)',
        }}
      />
      <div className="w-full max-w-md text-center relative z-10">
        <Image
          src="/logo.png"
          alt="BrandLegacy"
          width={196}
          height={56}
          priority
          className="h-14 w-auto mx-auto mb-8"
        />
        <div className="bg-bg-card border border-border rounded-2xl p-8 shadow-2xl">
          <p className="text-6xl font-bold text-brand-gold mb-4">404</p>
          <h2 className="text-lg font-semibold text-text-primary mb-2">
            Página não encontrada
          </h2>
          <p className="text-text-secondary text-sm mb-6">
            A página que você procura não existe ou foi movida.
          </p>
          <div className="flex gap-3 justify-center">
            <Link
              href="/dashboard"
              className="
                px-5 py-2.5 rounded-lg font-medium text-sm
                bg-brand-gold hover:bg-brand-gold-light
                text-bg-base transition-colors
              "
            >
              Ir ao Dashboard
            </Link>
            <Link
              href="/login"
              className="
                px-5 py-2.5 rounded-lg font-medium text-sm
                border border-border text-text-secondary
                hover:bg-bg-hover hover:text-text-primary
                transition-colors
              "
            >
              Fazer Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
