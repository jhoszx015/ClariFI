import type { CoachSummary } from '@/lib/ai/coach-summary'
import { AI_UNAVAILABLE_MESSAGE, markAiUnavailable } from '@/lib/ai/availability'

/** Chama `/api/coach` com o resumo agregado já autorizado pela pessoa. */

const ERROR_MESSAGES: Record<string, string> = {
  unavailable: AI_UNAVAILABLE_MESSAGE,
  rate_limited: 'Muitas análises em pouco tempo. Aguarde um minuto e tente de novo.',
  upstream_busy: 'O serviço de IA está sobrecarregado agora. Tente novamente em instantes.',
  refused: 'A IA não conseguiu analisar este resumo. Tente novamente mais tarde.',
  invalid_summary: 'O resumo não pôde ser enviado. Atualize a página e tente de novo.',
}

export type CoachAnalysisResult = { ok: true; analysis: string } | { ok: false; message: string }

export async function fetchCoachAnalysis(summary: CoachSummary): Promise<CoachAnalysisResult> {
  try {
    const response = await fetch('/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ summary }),
    })
    const data = (await response.json().catch(() => ({}))) as { analysis?: string; error?: string }
    if (!response.ok || !data.analysis) {
      if (data.error === 'unavailable') markAiUnavailable()
      return {
        ok: false,
        message:
          (data.error && ERROR_MESSAGES[data.error]) ||
          'Não foi possível gerar a análise agora. Verifique sua conexão e tente de novo.',
      }
    }
    return { ok: true, analysis: data.analysis.trim() }
  } catch {
    return { ok: false, message: 'Erro de conexão ao gerar a análise. Tente novamente em instantes.' }
  }
}
