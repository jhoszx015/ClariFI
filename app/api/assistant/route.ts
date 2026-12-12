import Anthropic from '@anthropic-ai/sdk'
import { NextResponse } from 'next/server'

/**
 * Assistente de IA do ClariFI (proxy para a API da Anthropic).
 *
 * Configuração (variáveis de ambiente no servidor — nunca use prefixo NEXT_PUBLIC_):
 * - ANTHROPIC_API_KEY  (obrigatória) chave da API.
 * - ANTHROPIC_MODEL    (opcional) modelo; padrão abaixo.
 *
 * Proteções: só aceita chamadas do próprio site, limita o tamanho da mensagem e aplica um
 * limite simples de requisições por IP. O limite fica em memória da instância serverless,
 * então é uma barreira contra abuso casual, não um controle forte.
 */

const DEFAULT_MODEL = 'claude-opus-5-5'
const MAX_MESSAGE_CHARS = 2000
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 10

const SYSTEM_PROMPT = `Você é o assistente financeiro do ClariFI, um app brasileiro de finanças comportamentais.
Responda em português do Brasil, de forma simples, direta e encorajadora, em no máximo 3 parágrafos curtos.
Ajude a pessoa a entender gastos, hábitos, orçamento e metas, e explique conceitos financeiros.
Você não tem acesso aos dados da conta da pessoa: se a pergunta depender deles, diga isso e peça os números necessários, sem inventar valores.
Não recomende investimentos, produtos ou instituições específicas; você não é consultor financeiro licenciado.`

const requestLog = new Map<string, number[]>()

function isRateLimited(key: string, now: number): boolean {
  const recent = (requestLog.get(key) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS)
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    requestLog.set(key, recent)
    return true
  }
  recent.push(now)
  requestLog.set(key, recent)
  if (requestLog.size > 5000) {
    // Evita crescimento sem limite na mesma instância.
    for (const [k, times] of requestLog) {
      if (times.every((t) => now - t >= RATE_LIMIT_WINDOW_MS)) requestLog.delete(k)
    }
  }
  return false
}

function clientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  return forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown'
}

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return false
  try {
    return new URL(origin).host === new URL(request.url).host
  } catch {
    return false
  }
}

let client: Anthropic | null = null
function getClient(apiKey: string): Anthropic {
  client ??= new Anthropic({ apiKey })
  return client
}

export async function POST(request: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: 'not_configured' }, { status: 503 })
  }

  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }

  if (isRateLimited(clientKey(request), Date.now())) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
  }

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
    const response = await getClient(apiKey).beta.messages.create({
      model: process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL,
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

    const text = response.content
      .flatMap((block) => (block.type === 'text' ? [block.text] : []))
      .join('\n')
      .trim()

    return NextResponse.json({
      reply: text || 'Não consegui gerar uma resposta agora. Tente reformular sua pergunta.',
    })
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ error: 'upstream_busy' }, { status: 503 })
    }
    if (error instanceof Anthropic.AuthenticationError) {
      console.error('[ClariFI] ANTHROPIC_API_KEY inválida ou sem permissão.')
      return NextResponse.json({ error: 'not_configured' }, { status: 503 })
    }
    if (error instanceof Anthropic.APIConnectionError) {
      return NextResponse.json({ error: 'network' }, { status: 502 })
    }
    if (error instanceof Anthropic.APIError) {
      console.error('[ClariFI] Erro da API Anthropic:', error.status, error.message)
      return NextResponse.json({ error: 'api_error' }, { status: 502 })
    }
    console.error('[ClariFI] Erro inesperado no assistente:', error)
    return NextResponse.json({ error: 'internal' }, { status: 500 })
  }
}
