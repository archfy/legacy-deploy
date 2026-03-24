import { fmtCurrency } from '@/lib/performance/format'

type Seq = { sequence_number: number; scheduled_date?: string; content_type?: string; description?: string; status: string; cost?: number }

export function InfluencerSequencePopover({ sequences, total, onClose }: { sequences: Seq[]; total: number; onClose: () => void }) {
  const allSeqs = Array.from({ length: total }, (_, i) => sequences.find(s => s.sequence_number === i + 1) ?? null)
  return (
    <div className="absolute right-0 top-full mt-1 z-50 bg-bg-card border border-border rounded-xl p-3 shadow-xl min-w-[220px]">
      <div className="flex justify-between items-center mb-2">
        <span className="text-text-primary text-xs font-semibold">Sequences ({sequences.length}/{total})</span>
        <button onClick={onClose} className="text-text-muted hover:text-text-primary cursor-pointer text-xs">✕</button>
      </div>
      <div className="space-y-1.5">
        {allSeqs.map((seq, i) => (
          <div key={i} className={`flex items-center gap-2 text-[10px] p-1.5 rounded ${seq ? 'bg-bg-base' : 'bg-bg-base/50'}`}>
            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${!seq ? 'bg-gray-500' : seq.status === 'published' ? 'bg-emerald-400' : seq.status === 'delayed' ? 'bg-red-400' : 'bg-yellow-400'}`} />
            <span className="text-text-secondary">#{i + 1}</span>
            {seq ? (
              <>
                <span className="text-text-muted truncate flex-1">{seq.content_type || '—'} {seq.scheduled_date?.slice(5) || ''}</span>
                {seq.cost && seq.cost > 0 && <span className="text-text-muted">{fmtCurrency(seq.cost, 0)}</span>}
              </>
            ) : <span className="text-text-muted/50">Não agendada</span>}
          </div>
        ))}
      </div>
    </div>
  )
}
