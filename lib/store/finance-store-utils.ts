import type { AccountBucketsState, Transaction } from '@/types'
import { computeNetWorth } from '@/lib/store/net-worth'

const NO_ACCOUNTS: AccountBucketsState = { cash: [], investments: [], vehicles: [], real_estate: [], other: [] }

export type DashboardSummary = {
  /** Patrimônio líquido, pela mesma regra da tela Contas (`computeNetWorth`). */
  totalBalance: number
  /** Dinheiro disponível (contas correntes + movimentações sem conta). */
  liquidBalance: number
  monthlyIncome: number
  monthlyExpenses: number
  monthlySavings: number
  savingsRate: number
  patrimonyEvolution: number[]
}

export function toDateOrFallback(value: unknown, fallback = new Date()) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) return parsed
  }
  return fallback
}

export function calculateDashboardSummary(
  transactions: Transaction[],
  accountBuckets: AccountBucketsState = NO_ACCOUNTS,
  now: Date = new Date(),
): DashboardSummary {
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth()

  const monthlyIncome = transactions
    .filter((t) => {
      const d = new Date(t.date)
      return t.type === 'income' && d.getFullYear() === currentYear && d.getMonth() === currentMonth
    })
    .reduce((sum, t) => sum + t.amount, 0)

  const monthlyExpenses = transactions
    .filter((t) => {
      const d = new Date(t.date)
      return t.type === 'expense' && d.getFullYear() === currentYear && d.getMonth() === currentMonth
    })
    .reduce((sum, t) => sum + t.amount, 0)

  const current = computeNetWorth({ accountBuckets, transactions })
  const monthlySavings = monthlyIncome - monthlyExpenses
  const savingsRate = monthlyIncome > 0 ? (monthlySavings / monthlyIncome) * 100 : 0

  // Fim de cada um dos últimos 6 meses. Bens e dívidas sem histórico entram com o valor atual,
  // então a variação mensal reflete apenas as transações.
  const patrimonyEvolution = Array.from({ length: 6 }, (_, i) => {
    const monthDate = new Date(currentYear, currentMonth - (5 - i), 1)
    const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0, 23, 59, 59, 999)
    return computeNetWorth({ accountBuckets, transactions, at: monthEnd }).netWorth
  })

  return {
    totalBalance: current.netWorth,
    liquidBalance: current.liquidBalance,
    monthlyIncome: Number(monthlyIncome.toFixed(2)),
    monthlyExpenses: Number(monthlyExpenses.toFixed(2)),
    monthlySavings: Number(monthlySavings.toFixed(2)),
    savingsRate: Number(savingsRate.toFixed(1)),
    patrimonyEvolution,
  }
}
