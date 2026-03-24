"use client"

type PlatformSummary = {
  platform: string
  handle: string
  followers: number
  engagement_rate: number
}

type MediaKitLink = {
  label: string
  url: string
}

type MediaKit = {
  headline: string | null
  short_bio: string | null
  categories: string[]
  audience_summary: string | null
  platform_summary_json: PlatformSummary[]
  links_json: MediaKitLink[]
}

type Props = {
  kit: MediaKit | null
  onGenerate?: () => void
  generating?: boolean
}

function formatFollowers(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

export default function CreatorMediaKitPanel({ kit, onGenerate, generating }: Props) {
  if (!kit) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center">
        <p className="text-sm text-gray-500 mb-3">Nenhum media kit configurado.</p>
        {onGenerate && (
          <button
            type="button"
            onClick={onGenerate}
            disabled={generating}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {generating ? 'Gerando...' : 'Gerar Media Kit'}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-4">
      {/* Headline */}
      {kit.headline && (
        <h3 className="text-lg font-bold text-gray-900">{kit.headline}</h3>
      )}

      {/* Bio */}
      {kit.short_bio && (
        <p className="text-sm text-gray-600">{kit.short_bio}</p>
      )}

      {/* Audience summary */}
      {kit.audience_summary && (
        <div className="bg-gray-50 rounded-lg p-3">
          <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Audiência</p>
          <p className="text-sm text-gray-800">{kit.audience_summary}</p>
        </div>
      )}

      {/* Categories */}
      {kit.categories.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase mb-1.5">Categorias</p>
          <div className="flex flex-wrap gap-1.5">
            {kit.categories.map((cat) => (
              <span key={cat} className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs rounded-full">
                {cat}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Platform summary */}
      {kit.platform_summary_json.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase mb-1.5">Plataformas</p>
          <div className="grid grid-cols-2 gap-2">
            {kit.platform_summary_json.map((p) => (
              <div key={`${p.platform}-${p.handle}`} className="bg-gray-50 rounded-lg p-2.5">
                <p className="text-xs font-medium text-gray-900">@{p.handle}</p>
                <p className="text-xs text-gray-500">{p.platform}</p>
                <p className="text-sm font-semibold text-gray-800 mt-1">
                  {formatFollowers(p.followers)} <span className="text-gray-400 font-normal">seguidores</span>
                </p>
                <p className="text-xs text-gray-500">{p.engagement_rate.toFixed(1)}% eng.</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Links */}
      {kit.links_json.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase mb-1.5">Links</p>
          <ul className="space-y-1">
            {kit.links_json.map((link, i) => (
              <li key={i}>
                <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
