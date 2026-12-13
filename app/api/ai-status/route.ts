import { NextResponse } from 'next/server'
import { getAiAvailability } from '@/lib/ai/server'

/**
 * Diz ao app se os recursos de IA podem ser usados agora, sem chamar a API da Anthropic.
 * Não expõe a chave nem detalhes da conta; só se está disponível e, se não, o motivo.
 */
export const dynamic = 'force-dynamic'

export function GET() {
  return NextResponse.json(getAiAvailability(), { headers: { 'Cache-Control': 'no-store' } })
}
