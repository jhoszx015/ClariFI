'use client'

import { useMemo } from 'react'
import { useFinanceStore } from '@/lib/store/finance-store'
import { buildCoachRecommendations } from '@/lib/analytics/coach-recommendations'
import { budgetLimitsByCategory } from '@/lib/data/budget-monarch'

/**
 * Recomendações do Coach para a conta ativa: as pendentes são calculadas dos dados do mês;
 * as concluídas vêm do histórico salvo quando o usuário marca "feito".
 */
export function useCoachRecommendations() {
  const transactions = useFinanceStore((s) => s.transactions)
  const goals = useFinanceStore((s) => s.goals)
  const budget = useFinanceStore((s) => s.budgetBudgetedByLineId)
  const history = useFinanceStore((s) => s.recommendations)

  return useMemo(() => {
    const doneIds = new Set(history.filter((r) => r.isActioned).map((r) => r.id))
    // O limite de cada categoria é o valor orçado em Orçamento.
    const categoryLimits = budgetLimitsByCategory(budget)
    const generated = buildCoachRecommendations({ transactions, goals, categoryLimits })
    return {
      active: generated.filter((r) => !doneIds.has(r.id)),
      completed: history.filter((r) => r.isActioned),
    }
  }, [transactions, goals, budget, history])
}
