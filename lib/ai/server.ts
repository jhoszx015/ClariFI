import Anthropic from '@anthropic-ai/sdk'
import { NextResponse } from 'next/server'

/**
 * Peças comuns às rotas de IA (`/api/assistant` e `/api/coach`). Só roda no servidor.
 *
 * Configuração (variáveis de ambiente no servidor — nunca use prefixo NEXT_PUBLIC_):
 * - ANTHROPIC_API_KEY  (obrigatória) chave da API.
 * - ANTHROPIC_MODEL    (opcional) modelo; padrão abaixo.
 *
 * O limite de requisições fica em memória da instância serverless: é uma barreira contra abuso
 * casual, não um controle forte.
 */

export const DEFAULT_MODEL = 'claude-opus-5-5'
const RATE_LIMIT_WINDOW_MS = 60_000

export function getModel() {
  return process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL
}

const requestLogs = new Map<string, Map<string, number[]>>()

function isRateLimited(bucket: string, key: string, maxRequests: number, now: number): boolean {
  let log = requestLogs.get(bucket)
  if (!log) {
    log = new Map()
    requestLogs.set(bucket, log)
  }
  const recent = (log.get(key) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS)
  if (recent.length >= maxRequests) {
    log.set(key, recent)
    return true
  }
  recent.push(now)
  log.set(key, recent)
  if (log.size > 5000) {
    // Evita crescimento sem limite na mesma instância.
    for (const [k, times] of log) {
      if (times.every((t) => now - t >= RATE_LIMIT_WINDOW_MS)) log.delete(k)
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
export function getClient(apiKey: string): Anthropic {
  client ??= new Anthropic({ apiKey })
  return client
}

/**
 * Verificações comuns antes de chamar a IA. Retorna a chave da API ou a resposta de erro.
 */
export function guardAiRequest(
  request: Request,
  options: { bucket: string; maxRequestsPerMinute: number },
): { apiKey: string } | { response: NextResponse } {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) return { response: NextResponse.json({ error: 'not_configured' }, { status: 503 }) }
  if (!isSameOrigin(request)) return { response: NextResponse.json({ error: 'forbidden' }, { status: 403 }) }
  if (isRateLimited(options.bucket, clientKey(request), options.maxRequestsPerMinute, Date.now())) {
    return { response: NextResponse.json({ error: 'rate_limited' }, { status: 429 }) }
  }
  return { apiKey }
}

/** Junta os blocos de texto da resposta. */
export function responseText(response: { content: Array<{ type: string }> }): string {
  return response.content
    .flatMap((block) => (block.type === 'text' ? [(block as { type: 'text'; text: string }).text] : []))
    .join('\n')
    .trim()
}

/** Converte erros do SDK em respostas HTTP sem expor detalhes ao navegador. */
export function aiErrorResponse(error: unknown, context: string): NextResponse {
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
    console.error(`[ClariFI] Erro da API Anthropic (${context}):`, error.status, error.message)
    return NextResponse.json({ error: 'api_error' }, { status: 502 })
  }
  console.error(`[ClariFI] Erro inesperado (${context}):`, error)
  return NextResponse.json({ error: 'internal' }, { status: 500 })
}
