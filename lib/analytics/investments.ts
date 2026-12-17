import type { AssetAccountItem, Transaction } from '@/types'

/**
 * Investimentos em Patrimônio, só com o que o usuário registrou:
 * - a distribuição vem das aplicações cadastradas no grupo Investimentos;
 * - os aportes vêm das despesas na categoria Investimentos (é assim que o Orçamento pede para registrar).
 * O ClariFI não guarda o histórico de rentabilidade, então nada aqui projeta ou estima desempenho.
 */

export type InvestmentSlice = {
  id: string
  name: string
  value: number
  /** Fração do total investido (0–1). */
  share: number
}

export function investmentAllocation(items: AssetAccountItem[]): InvestmentSlice[] {
  const assets = items.filter(
    (item) => item.kind !== 'liability' && Number.isFinite(item.amount) && item.amount > 0,
  )
  const total = assets.reduce((sum, item) => sum + item.amount, 0)
  if (total <= 0) return []
  return assets
    .map((item) => ({ id: item.id, name: item.name, value: item.amount, share: item.amount / total }))
    .sort((a, b) => b.value - a.value)
}

export type ContributionMonth = {
  /** `AAAA-MM` */
  key: string
  /** Rótulo curto em português, sem ponto: "jul", "ago". */
  label: string
  amount: number
}

const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'short' })

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

export function monthlyInvestmentContributions(
  transactions: Pick<Transaction, 'date' | 'type' | 'amount' | 'category'>[],
  now: Date = new Date(),
  months = 6,
): ContributionMonth[] {
  const points = Array.from({ length: months }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1)
    return { key: monthKey(d), label: monthLabel.format(d).replace('.', ''), amount: 0 }
  })
  const byKey = new Map(points.map((p) => [p.key, p]))
  for (const t of transactions) {
    if (t.type !== 'expense' || t.category !== 'investimentos') continue
    const d = new Date(t.date)
    if (Number.isNaN(d.getTime()) || !Number.isFinite(t.amount)) continue
    const point = byKey.get(monthKey(d))
    if (point) point.amount += t.amount
  }
  for (const p of points) p.amount = Math.round(p.amount * 100) / 100
  return points
}
