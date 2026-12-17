import { ContasMonarchView } from '@/components/clarifi/contas-monarch-view'
import { InvestmentsSummary } from '@/components/clarifi/investments-summary'
import { CompoundInterestCalculator } from '@/components/clarifi/compound-interest-calculator'

/** Patrimônio: contas, investimentos, bens e dívidas num só lugar (antes, abas Contas e Investimentos). */
export default function PatrimonioPage() {
  return (
    <div className="space-y-10 pb-8">
      <ContasMonarchView />
      <InvestmentsSummary />
      <CompoundInterestCalculator />
    </div>
  )
}
