import { redirect } from 'next/navigation'

/** Rota antiga: Contas e Investimentos viraram a aba Patrimônio. */
export default function ContasRedirectPage() {
  redirect('/dashboard/patrimonio')
}
