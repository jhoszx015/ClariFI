import { NextResponse } from 'next/server'
import { aiErrorResponse, getClient, getModel, guardAiRequest, responseText } from '@/lib/ai/server'

/**
 * Assistente de IA do ClariFI (proxy para a API da Anthropic).
 * Proteções e configuração: ver `lib/ai/server.ts`.
 * Não recebe dados da conta da pessoa — só a pergunta digitada.
 */

const MAX_MESSAGE_CHARS = 2000

const SYSTEM_PROMPT = `Você é o assistente financeiro do ClariFI, um app brasileiro de finanças comportamentais.
Responda em português do Brasil, de forma simples, direta e encorajadora, em no máximo 3 parágrafos curtos.
Ajude a pessoa a entender gastos, hábitos, orçamento e metas, e explique conceitos financeiros.
Você não tem acesso aos dados da conta da pessoa: se a pergunta depender deles, diga isso e peça os números necessários, sem inventar valores.
Não recomende investimentos, produtos ou instituições específicas; você não é consultor financeiro licenciado.`

export async function POST(request: Request) {
  const guard = guardAiRequest(request, { bucket: 'assistant', maxRequestsPerMinute: 10 })
  if ('response' in guard) return guard.response

  let message = ''
  try {
    const body = (await request.json()) as { message?: unknown }
    message = typeof body.message === 'string' ? body.message.trim() : ''
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  }

  if (!message) {
    return NextResponse.json({ error: 'empty_message' }, { status: 400 })
  }
  if (message.length > MAX_MESSAGE_CHARS) {
    return NextResponse.json({ error: 'message_too_long' }, { status: 413 })
  }

  try {
    const response = await getClient(guard.apiKey).beta.messages.create({
      model: getModel(),
      max_tokens: 16000,
      // Chat curto: esforço baixo reduz custo e latência.
      output_config: { effort: 'low' },
      // Se o modelo recusar por política, a API tenta automaticamente um modelo alternativo.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: message }],
    })

    if (response.stop_reason === 'refusal') {
      return NextResponse.json({
        reply: 'Não posso ajudar com esse pedido. Tente perguntar de outra forma sobre suas finanças.',
      })
    }

    return NextResponse.json({
      reply: responseText(response) || 'Não consegui gerar uma resposta agora. Tente reformular sua pergunta.',
    })
  } catch (error) {
    return aiErrorResponse(error, 'assistente')
  }
}
