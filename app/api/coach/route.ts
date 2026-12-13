import { NextResponse } from 'next/server'
import { aiErrorResponse, getClient, getModel, guardAiRequest, responseText } from '@/lib/ai/server'
import { coachSummarySchema } from '@/lib/ai/coach-summary'

/**
 * Análise do Coach com IA. Recebe apenas o resumo agregado montado no navegador
 * (`buildCoachSummary`), que a pessoa viu e autorizou enviar. O schema rejeita qualquer
 * campo extra, então textos livres (descrições, nomes) não passam.
 * Proteções e configuração: ver `lib/ai/server.ts`.
 */

const SYSTEM_PROMPT = `Você é o coach financeiro do ClariFI, um app brasileiro de finanças comportamentais.
Você recebe um resumo agregado, em JSON, das finanças do mês de uma pessoa. Os valores estão em reais (R$).

Regras:
- Use somente os números do resumo. Não invente valores, médias de mercado, taxas, rendimentos nem fatos que não estejam nele.
- Quando interpretar um número, use linguagem de hipótese ("pode indicar", "talvez", "vale observar"), nunca afirme intenções ou causas.
- O mês pode não ter terminado: considere diasDecorridosNoMes e diasNoMes antes de comparar com o mês anterior.
- "comprasComSinalDeImpulsoNoMes" vem de um detector automático baseado no histórico; trate como sinal a confirmar, não como fato.
- Não recomende investimentos, produtos, instituições ou alocação de carteira. Você não é consultor financeiro licenciado.
- Se faltarem dados para alguma conclusão, diga isso.

Formato (português do Brasil, até 220 palavras, sem tabelas):
**O que os números mostram** — 2 a 4 tópicos curtos, citando os valores do resumo.
**Sugestões para este mês** — 2 ou 3 tópicos práticos de comportamento e organização.`

const MAX_BODY_CHARS = 20_000

export async function POST(request: Request) {
  const guard = guardAiRequest(request, { bucket: 'coach', maxRequestsPerMinute: 3 })
  if ('response' in guard) return guard.response

  let raw = ''
  try {
    raw = await request.text()
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  }
  if (raw.length > MAX_BODY_CHARS) {
    return NextResponse.json({ error: 'message_too_long' }, { status: 413 })
  }

  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  }
  const parsed = coachSummarySchema.safeParse((json as { summary?: unknown })?.summary)
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_summary' }, { status: 400 })
  }

  try {
    const response = await getClient(guard.apiKey).beta.messages.create({
      model: getModel(),
      max_tokens: 16000,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: `Resumo agregado do mês:\n${JSON.stringify(parsed.data, null, 2)}`,
        },
      ],
    })

    if (response.stop_reason === 'refusal') {
      return NextResponse.json({ error: 'refused' }, { status: 422 })
    }
    const text = responseText(response)
    if (!text) return NextResponse.json({ error: 'empty' }, { status: 502 })
    return NextResponse.json({ analysis: text })
  } catch (error) {
    return aiErrorResponse(error, 'coach')
  }
}
