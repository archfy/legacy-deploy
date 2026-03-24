// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/sentiment.ts
// ═══════════════════════════════════════════════════════════════════════
// 2-tier sentiment analysis transplanted from donor:
//   1. Claude API (Haiku) — real semantic analysis
//   2. Heuristic fallback (PT-BR/EN keywords) — always available
// ═══════════════════════════════════════════════════════════════════════

import { env } from '@/lib/env'
import { logSocial } from './observability'

const POSITIVE_WORDS = ['amo', 'amei', 'incrível', 'maravilh', 'perfect', 'love', 'amazing', 'ótimo', 'excelente', 'recomendo', 'top', 'melhor', 'lindo', '❤️', '🔥', '😍']
const NEGATIVE_WORDS = ['ruim', 'péssim', 'horrível', 'odei', 'nojo', 'fake', 'golpe', 'scam', 'fraude', 'decepcion', 'pior', 'lixo', 'nunca mais', '😡', '🤮', '👎']

/** Quick heuristic sentiment — instant, always available */
export function quickSentiment(text: string): 'positive' | 'negative' | 'neutral' {
  if (!text || text.length < 3) return 'neutral'
  const lower = text.toLowerCase()
  let pos = 0, neg = 0
  for (const p of POSITIVE_WORDS) { if (lower.includes(p)) pos++ }
  for (const n of NEGATIVE_WORDS) { if (lower.includes(n)) neg++ }
  if (pos > neg && pos > 0) return 'positive'
  if (neg > pos && neg > 0) return 'negative'
  return 'neutral'
}

/** Claude API sentiment analysis — returns real result */
export async function analyzeSentimentAI(text: string): Promise<'positive' | 'negative' | 'neutral'> {
  const apiKey = env.ANTHROPIC_API_KEY
  if (!apiKey) return quickSentiment(text)

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 10,
        messages: [{
          role: 'user',
          content: `Classify the sentiment of this Instagram text as exactly one word: positive, negative, or neutral.\n\nText: "${text.substring(0, 500)}"\n\nSentiment:`,
        }],
      }),
      signal: AbortSignal.timeout(5000),
    })

    if (!res.ok) throw new Error(`API ${res.status}`)
    const data = await res.json() as { content?: Array<{ text?: string }> }
    const answer = (data.content?.[0]?.text ?? '').toLowerCase().trim()

    if (answer.includes('positive')) return 'positive'
    if (answer.includes('negative')) return 'negative'
    return 'neutral'
  } catch (err) {
    logSocial('sentiment_ai_fallback', {
      level: 'warn',
      message: `Claude sentiment failed, using heuristic: ${err instanceof Error ? err.message : String(err)}`,
    })
    return quickSentiment(text)
  }
}

/** Analyze sentiment — uses AI if available, falls back to heuristic */
export async function analyzeSentiment(text: string): Promise<'positive' | 'negative' | 'neutral'> {
  if (!text || text.length < 3) return 'neutral'
  if (env.ANTHROPIC_API_KEY) return analyzeSentimentAI(text)
  return quickSentiment(text)
}
