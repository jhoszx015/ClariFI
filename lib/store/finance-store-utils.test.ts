import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calculateDashboardSummary, toDateOrFallback } from '@/lib/store/finance-store-utils'
import { tx } from '@/tests/factories'

describe('toDateOrFallback', () => {
  const fallback = new Date(2000, 0, 1)
  it('aceita Date válida, string ISO e número', () => {
    const d = new Date(2026, 1, 3)
    expect(toDateOrFallback(d, fallback)).toBe(d)
    expect(toDateOrFallback('2026-02-03T00:00:00.000Z', fallback).toISOString()).toBe('2026-02-03T00:00:00.000Z')
    expect(toDateOrFallback(0, fallback).getTime()).toBe(0)
  })
  it('usa o fallback para valores inválidos', () => {
    expect(toDateOrFallback('não é data', fallback)).toBe(fallback)
    expect(toDateOrFallback(undefined, fallback)).toBe(fallback)
    expect(toDateOrFallback(new Date('x'), fallback)).toBe(fallback)
  })
})

describe('calculateDashboardSummary', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 5, 15, 12))
  })
  afterEach(() => vi.useRealTimers())

  it('separa o mês atual do saldo acumulado', () => {
    const s = calculateDashboardSummary([
      tx({ amount: 3000, type: 'income', date: new Date(2026, 4, 5) }), // maio
      tx({ amount: 4000, type: 'income', date: new Date(2026, 5, 5) }),
      tx({ amount: 1000, date: new Date(2026, 5, 6) }),
    ])
    expect(s.totalBalance).toBe(6000)
    expect(s.monthlyIncome).toBe(4000)
    expect(s.monthlyExpenses).toBe(1000)
    expect(s.monthlySavings).toBe(3000)
    expect(s.savingsRate).toBe(75)
  })

  it('sem receita no mês, a taxa de poupança é 0 (sem divisão por zero)', () => {
    const s = calculateDashboardSummary([tx({ amount: 50, date: new Date(2026, 5, 2) })])
    expect(s.savingsRate).toBe(0)
  })

  it('evolução do patrimônio acumula até o fim de cada um dos 6 meses', () => {
    const s = calculateDashboardSummary([
      tx({ amount: 1000, type: 'income', date: new Date(2026, 1, 10) }), // fev
      tx({ amount: 500, type: 'income', date: new Date(2026, 4, 10) }), // mai
    ])
    // jan, fev, mar, abr, mai, jun
    expect(s.patrimonyEvolution).toEqual([0, 1000, 1000, 1000, 1500, 1500])
  })
})
