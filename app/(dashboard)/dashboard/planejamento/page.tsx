import { redirect } from 'next/navigation'

/** Rota antiga: planejamento foi unificado em Investimentos, hoje parte de Patrimônio. */
export default function PlanejamentoRedirectPage() {
  redirect('/dashboard/patrimonio#investimentos')
}
