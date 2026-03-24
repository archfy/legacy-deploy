'use client'
import { PROVIDER_LABELS } from '@/lib/integrations/provider-registry'
import Link from 'next/link'
import type { Tab } from '@/lib/hooks/useMetricsDashboard'
import type { ReactNode } from 'react'

function MetaIcon() { return <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4"><path d="M12 2.04C6.5 2.04 2 6.53 2 12.06C2 17.06 5.66 21.21 10.44 21.96V14.96H7.9V12.06H10.44V9.85C10.44 7.34 11.93 5.96 14.22 5.96C15.31 5.96 16.45 6.15 16.45 6.15V8.62H15.19C13.95 8.62 13.56 9.39 13.56 10.18V12.06H16.34L15.89 14.96H13.56V21.96C18.34 21.21 22 17.06 22 12.06C22 6.53 17.5 2.04 12 2.04Z"/></svg> }
function GoogleIcon() { return <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg> }
function ShopifyIcon() { return <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4"><path d="M15.34 3.03c-.04 0-.08.03-.12.03-.04 0-.48.12-.48.12s-.64-.64-.72-.72a.5.5 0 0 0-.36-.12h-.04c-.04-.04-.12-.12-.2-.16-.52-.52-1.2-.76-2.04-.72-.04 0-.12 0-.16.04A2.67 2.67 0 0 0 9.7 0c-1.52.2-2.28 1.88-2.52 2.84l-1.76.56c0 .04-.84.88-.84 3.16 0 5.36 3.6 11.4 3.6 11.4l6.04-2.08S15.5 3.35 15.5 3.15c0-.08-.08-.12-.16-.12z" fill="#95BF47"/></svg> }
function SparklesIcon() { return <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path d="M10 1l2.39 5.75L18 9.27l-4.55 3.56L14.76 19 10 15.67 5.24 19l1.31-6.17L2 9.27l5.61-2.52L10 1z"/></svg> }

const TAB_CONFIG: { key: Tab; label: string; icon: ReactNode; providerKey?: string }[] = [
  { key: 'meta', label: PROVIDER_LABELS.meta_ads, icon: <MetaIcon /> },
  { key: 'google', label: PROVIDER_LABELS.google_ads, icon: <GoogleIcon /> },
  { key: 'yampi', label: PROVIDER_LABELS.yampi, icon: <ShopifyIcon /> },
  { key: 'influenciadores', label: 'Influenciadores', icon: <SparklesIcon /> },
]

export function MetricsTabs({ activeTab, setActiveTab, forcedTab, connected }: {
  activeTab: Tab; setActiveTab: (t: Tab) => void; forcedTab: Tab | null | undefined
  connected: Record<Tab, boolean>
}) {
  if (forcedTab) {
    const t = TAB_CONFIG.find(tc => tc.key === forcedTab)
    if (!t) return null
    return (
      <div className="flex items-center gap-3">
        <div className="flex gap-1 bg-bg-card border border-border rounded-xl p-1">
          <div className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-lg bg-brand-gold text-bg-base shadow-md">
            {t.icon}<span>{t.label}</span>
            <span className={`status-dot flex-shrink-0 ${connected[t.key] ? 'status-dot-connected' : 'status-dot-disconnected'}`} />
          </div>
        </div>
        <Link href="/metricas" className="text-xs text-text-muted hover:text-brand-gold transition-colors">Ver todas as métricas</Link>
      </div>
    )
  }
  return (
    <div className="flex gap-1 bg-bg-card border border-border rounded-xl p-1 overflow-x-auto whitespace-nowrap">
      {TAB_CONFIG.map(({ key, label, icon }) => (
        <button key={key} onClick={() => setActiveTab(key)}
          className={`flex-1 min-w-0 flex items-center justify-center gap-1.5 px-3 py-2 md:px-4 md:py-2.5 text-xs md:text-sm font-medium rounded-lg transition-all cursor-pointer ${activeTab === key ? 'bg-brand-gold text-bg-base shadow-md' : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'}`}>
          {icon}<span className="truncate">{label}</span>
          <span className={`status-dot flex-shrink-0 ${connected[key] ? 'status-dot-connected' : 'status-dot-disconnected'}`} />
        </button>
      ))}
    </div>
  )
}

export { SparklesIcon }
