import { redirect } from 'next/navigation'

/** Rota antiga: Investimentos agora é uma seção de Patrimônio, só com dados reais. */
export default function InvestimentosRedirectPage() {
  redirect('/dashboard/patrimonio#investimentos')
}
