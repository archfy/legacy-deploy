"use client"

import { useState, Suspense } from 'react'
import PipelineBoard from '@/components/pipeline/PipelineBoard'
import CardDetailDrawer from '@/components/pipeline/CardDetailDrawer'
import { usePipelineBoard } from '@/lib/hooks/usePipelineBoard'
import { useWorkspaceId } from '@/lib/hooks/useWorkspaceId'

function PipelineContent() {
  const workspaceId = useWorkspaceId()
  const [selectedCard, setSelectedCard] = useState<string | null>(null)
  const { boardId, cards, loading, moving, moveCard } = usePipelineBoard(workspaceId, 'creators')

  const handleMove = (cardId: string, toStage: string) => {
    moveCard(cardId, toStage)
    setSelectedCard(null) // close drawer after move
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Pipeline</h1>
          <p className="text-sm text-gray-500 mt-0.5">Fluxo operacional de creators, menções e conteúdo</p>
        </div>
        <div className="flex items-center gap-3">
          {moving && <span className="text-xs text-blue-500 animate-pulse">Movendo...</span>}
          {boardId && <span className="text-xs text-gray-400 font-mono">{boardId.slice(0, 8)}</span>}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="text-center space-y-2">
            <div className="w-8 h-8 border-2 border-blue-300 border-t-blue-600 rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-500">Carregando pipeline...</p>
          </div>
        </div>
      ) : cards.length === 0 ? (
        <div className="text-center py-16 space-y-3">
          <p className="text-4xl">📋</p>
          <p className="text-sm text-gray-500">Pipeline vazio. Cards serão criados via API ou integração com Social Listening e Creators.</p>
        </div>
      ) : (
        <PipelineBoard cards={cards} onCardClick={setSelectedCard} />
      )}

      <CardDetailDrawer
        cardId={selectedCard ?? ''}
        workspaceId={workspaceId}
        open={!!selectedCard}
        onClose={() => setSelectedCard(null)}
        onMove={handleMove}
      />
    </div>
  )
}

export default function PipelinePage() {
  return <Suspense fallback={<p className="text-sm text-gray-500 py-4">Carregando...</p>}><PipelineContent /></Suspense>
}
