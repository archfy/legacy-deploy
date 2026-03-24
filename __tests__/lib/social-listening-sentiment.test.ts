// ═══════════════════════════════════════════════════════════════════════
// Social Listening — Sentiment tests
// ═══════════════════════════════════════════════════════════════════════

import { describe, it, expect } from 'vitest'
import { quickSentiment } from '@/lib/social-listening/sentiment'

describe('quickSentiment — heuristic', () => {
  it('returns neutral for empty/short text', () => {
    expect(quickSentiment('')).toBe('neutral')
    expect(quickSentiment('ok')).toBe('neutral')
  })

  it('detects positive PT-BR', () => {
    expect(quickSentiment('amei esse produto, incrível!')).toBe('positive')
    expect(quickSentiment('maravilhoso, recomendo demais')).toBe('positive')
    expect(quickSentiment('top demais esse look')).toBe('positive')
  })

  it('detects negative PT-BR', () => {
    expect(quickSentiment('péssimo atendimento, horrível')).toBe('negative')
    expect(quickSentiment('parece golpe, fraude total')).toBe('negative')
    expect(quickSentiment('nunca mais compro, lixo')).toBe('negative')
  })

  it('detects positive EN', () => {
    expect(quickSentiment('I love this, amazing product')).toBe('positive')
    expect(quickSentiment('perfect fit!')).toBe('positive')
  })

  it('detects negative EN', () => {
    expect(quickSentiment('total scam, fake product')).toBe('negative')
  })

  it('detects emoji sentiment', () => {
    expect(quickSentiment('❤️🔥😍')).toBe('positive')
    expect(quickSentiment('😡🤮👎')).toBe('negative')
  })

  it('neutral when balanced', () => {
    expect(quickSentiment('produto normal, nada demais')).toBe('neutral')
  })

  it('positive wins when more positive than negative', () => {
    expect(quickSentiment('amei e recomendo, mas um pouco ruim na entrega')).toBe('positive')
  })
})
