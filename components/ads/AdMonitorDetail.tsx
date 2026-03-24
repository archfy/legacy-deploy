"use client"

type AdFlag = {
  id: string; entity_type: string; entity_id: string; ad_platform: string
  external_ad_id: string | null; campaign_name: string | null; adset_name: string | null
  ad_name: string | null; status: string; observed_at: string; metadata_json: Record<string, unknown>
}

type Props = { flag: AdFlag | null; open: boolean; onClose: () => void; onUnlink?: (id: string) => void }

export default function AdMonitorDetail({ flag, open, onClose, onUnlink }: Props) {
  if (!open || !flag) return null
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white shadow-xl overflow-y-auto">
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-900">Detalhe do Ad</h2>
            <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
          </div>

          <div className="space-y-3 text-sm">
            <div><span className="text-gray-500">Plataforma:</span> <span className="font-medium">{flag.ad_platform}</span></div>
            <div><span className="text-gray-500">Campanha:</span> <span className="font-medium">{flag.campaign_name ?? '—'}</span></div>
            <div><span className="text-gray-500">Adset:</span> <span className="font-medium">{flag.adset_name ?? '—'}</span></div>
            <div><span className="text-gray-500">Anúncio:</span> <span className="font-medium">{flag.ad_name ?? '—'}</span></div>
            <div><span className="text-gray-500">Entity:</span> <span className="font-medium">{flag.entity_type} · {flag.entity_id}</span></div>
            <div><span className="text-gray-500">Status:</span> <span className={`ml-1 px-2 py-0.5 rounded-full text-xs ${flag.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>{flag.status}</span></div>
            <div><span className="text-gray-500">Observado em:</span> <span>{new Date(flag.observed_at).toLocaleString('pt-BR')}</span></div>
            {flag.external_ad_id && <div><span className="text-gray-500">Ad ID externo:</span> <span className="font-mono text-xs">{flag.external_ad_id}</span></div>}
          </div>

          {onUnlink && (
            <button type="button" onClick={() => onUnlink(flag.id)}
              className="w-full mt-4 px-4 py-2 rounded-lg bg-red-50 text-red-700 text-sm font-medium hover:bg-red-100">
              Desvincular
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
