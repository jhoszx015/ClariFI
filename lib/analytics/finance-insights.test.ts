import { describe, expect, it } from 'vitest'
import {
  addMonths,
  buildMonthlyInsights,
  forecastEndOfMonthBalance,
  formatPct,
  monthKey,
  sumByType,
  topGrowthCategories,
  totalsByCategory,
} from '@/lib/analytics/finance-insights'
import { tx } from '@/tests/factories'

const REF = new Date(2026, 5, 10, 12) // 10/jun/2026 (junho tem 30 dias)

describe('monthKey / addMonths', () => {
  it('formata ano-mês com zero à esquerda', () => {
    expect(monthKey(new Date(2026, 0, 15))).toBe('2026-01')
  })
  it('volta um mês atravessando o ano', () => {
    expect(monthKey(addMonths(new Date(2026, 0, 15), -1))).toBe('2025-12')
  })
})

describe('somatórios', () => {
  const list = [
    tx({ amount: 1000, type: 'income', category: 'salario', date: REF }),
    tx({ amount: 200, category: 'lazer', date: REF }),
    tx({ amount: 50, category: 'lazer', date: REF }),
    tx({ amount: 80, category: 'transporte', date: REF }),
  ]
  it('soma por tipo', () => {
    expect(sumByType(list, 'income')).toBe(1000)
    expect(sumByType(list, 'expense')).toBe(330)
  })
  it('agrupa só despesas por categoria', () => {
    expect(totalsByCategory(list)).toEqual({ lazer: 250, transporte: 80 })
  })
  it('ordena as categorias que mais cresceram', () => {
    const rows = topGrowthCategories({ lazer: 300, transporte: 90 }, { lazer: 100, transporte: 100 })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ category: 'lazer', delta: 200, pct: 200 })
  })
})

describe('forecastEndOfMonthBalance', () => {
  it('desconta só as despesas que faltam no ritmo diário, sem extrapolar receitas', () => {
    // 10 dias, R$ 1.000 gastos => R$ 100/dia; faltam 20 dias => R$ 2.000
    const v = forecastEndOfMonthBalance({
      startingBalance: 5000,
      incomeSoFar: 8000,
      expensesSoFar: 1000,
      referenceDate: REF,
    })
    expect(v).toBe(3000)
  })
  it('no último dia do mês a previsão é o próprio saldo', () => {
    const v = forecastEndOfMonthBalance({
      startingBalance: 1234,
      incomeSoFar: 0,
      expensesSoFar: 999,
      referenceDate: new Date(2026, 5, 30),
    })
    expect(v).toBe(1234)
  })
})

describe('formatPct', () => {
  it('usa um único sinal de +', () => {
    expect(formatPct(100)).toBe('+100%')
    expect(formatPct(-20)).toBe('-20%')
    expect(formatPct(0)).toBe('0%')
  })
})

describe('buildMonthlyInsights', () => {
  it('compara com o mês anterior e não gera "++"', () => {
    const prev = new Date(2026, 4, 10, 12)
    const r = buildMonthlyInsights({
      totalBalance: 10000,
      referenceDate: REF,
      transactions: [
        tx({ amount: 100, category: 'lazer', date: prev }),
        tx({ amount: 200, category: 'lazer', date: REF }),
      ],
    })
    expect(r.deltaExpensePct).toBe(100)
    expect(r.topGrowth[0].category).toBe('lazer')
    const texts = r.messages.map((m) => m.text).join(' ')
    expect(texts).toContain('100% a mais')
    expect(texts).toContain('(+100% vs mês passado)')
    expect(texts).not.toContain('++')
  })
  it('sinaliza risco quando a previsão fica negativa', () => {
    const r = buildMonthlyInsights({
      totalBalance: 100,
      referenceDate: REF,
      transactions: [tx({ amount: 1000, date: REF })],
    })
    expect(r.riskNegative).toBe(true)
  })
})
