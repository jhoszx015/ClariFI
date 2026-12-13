import { AI_UNAVAILABLE_MESSAGE, markAiUnavailable } from '@/lib/ai/availability'

/**
 * Assistente via API Anthropic (rota /api/assistant).
 * Sem chave configurada, retorna aviso honesto — sem respostas simuladas.
 */

/** Mesmo limite aplicado no servidor. */
export const ASSISTANT_MAX_MESSAGE_CHARS = 2000

const ERROR_MESSAGES: Record<string, string> = {
  unavailable: AI_UNAVAILABLE_MESSAGE,
  rate_limited: 'Muitas perguntas em pouco tempo. Aguarde um minuto e tente de novo.',
  upstream_busy: 'O assistente está sobrecarregado agora. Tente novamente em instantes.',
  message_too_long: `Sua mensagem passou de ${ASSISTANT_MAX_MESSAGE_CHARS} caracteres. Tente resumir a pergunta.`,
}

export async function fetchAssistantReply(userText: string): Promise<string> {
  const raw = userText.trim()
  if (!raw) {
    return 'Escreva uma pergunta para eu poder ajudar.'
  }
  if (raw.length > ASSISTANT_MAX_MESSAGE_CHARS) {
    return ERROR_MESSAGES.message_too_long
  }

  try {
    const response = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: raw }),
    })

    const data = (await response.json().catch(() => ({}))) as { reply?: string; error?: string }

    if (!response.ok) {
      if (data.error === 'unavailable') markAiUnavailable()
      return (
        (data.error && ERROR_MESSAGES[data.error]) ||
        'Não foi possível obter uma resposta agora. Verifique sua conexão e tente de novo.'
      )
    }

    return data.reply?.trim() || 'Resposta vazia. Tente outra pergunta.'
  } catch {
    return 'Erro de conexão ao falar com o assistente. Tente novamente em instantes.'
  }
}
