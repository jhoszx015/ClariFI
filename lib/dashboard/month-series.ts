import type { Transaction } from '@/types'

/**
 * Série mensal do painel, calculada só a partir dos lançamentos do usuário e do patrimônio
 * de fim de mês que a store já calcula. Nada aqui é estimado: mês sem lançamento vale 0.
 */

export type MonthMetric = 'patrimony' | 'income' | 'expenses' | 'savings'

export type MonthPoint = {
  /** `AAAA-MM` */
  key: string
  /** Rótulo curto em português, sem ponto: "jul", "ago". */
  label: string
  income: number
  expenses: number
  savings: number
  /** Patrimônio no fim do mês; `null` quando a store não tem o valor. */
  patrimony: number | null
}

const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'short' })

const round2 = (n: number) => Math.round(n * 100) / 100

export function monthSeries(
  transactions: Pick<Transaction, 'date' | 'type' | 'amount'>[],
  patrimonyEvolution: number[] = [],
  now: Date = new Date(),
  months = 6,
): MonthPoint[] {
  const points: MonthPoint[] = Array.from({ length: months }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1)
    // patrimonyEvolution traz os últimos N meses terminando no atual (alinhados pela direita).
    const pIndex = patrimonyEvolution.length - (months - i)
    return {
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: monthLabel.format(d).replace('.', ''),
      income: 0,
      expenses: 0,
      savings: 0,
      patrimony: pIndex >= 0 && Number.isFinite(patrimonyEvolution[pIndex]) ? patrimonyEvolution[pIndex] : null,
    }
  })
  const byKey = new Map(points.map((p) => [p.key, p]))
  for (const t of transactions) {
    const d = new Date(t.date)
    if (Number.isNaN(d.getTime())) continue
    const p = byKey.get(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
    if (!p) continue
    if (t.type === 'income') p.income += t.amount
    else if (t.type === 'expense') p.expenses += t.amount
  }
  for (const p of points) {
    p.income = round2(p.income)
    p.expenses = round2(p.expenses)
    p.savings = round2(p.income - p.expenses)
  }
  return points
}

/**
 * Variação percentual entre o mês atual e o anterior. `null` quando não há base
 * (mês anterior zerado ou ausente): melhor não mostrar do que mostrar um número sem sentido.
 */
export function monthDelta(points: MonthPoint[], metric: MonthMetric): number | null {
  if (points.length < 2) return null
  const cur = points[points.length - 1][metric]
  const prev = points[points.length - 2][metric]
  if (cur === null || prev === null || Math.abs(prev) < 1) return null
  return ((cur - prev) / Math.abs(prev)) * 100
}
