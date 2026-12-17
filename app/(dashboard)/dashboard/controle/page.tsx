import { redirect } from 'next/navigation'

/** Rota antiga: "Controle de consumo" saiu; os limites por categoria são os valores do Orçamento. */
export default function ControleRedirectPage() {
  redirect('/dashboard/orcamento')
}
