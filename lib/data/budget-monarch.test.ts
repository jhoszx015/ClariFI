import { describe, expect, it } from 'vitest'
import {
  BUDGET_LINE_IDS,
  BUDGET_TEMPLATE,
  budgetLimitsByCategory,
  budgetProgress,
  mergeCategoryLimitsIntoBudget,
  metricActual,
} from '@/lib/data/budget-monarch'
import { tx } from '@/tests/factories'

describe('BUDGET_TEMPLATE', () => {
  it('começa sem valores orçados de demonstração', () => {
    for (const group of BUDGET_TEMPLATE) {
      for (const line of group.lines) expect(line.defaultBudgeted).toBe(0)
    }
  })

  it('todo valor realizado vem das transações', () => {
    const ref = new Date(2026, 5, 15)
    const empty = BUDGET_TEMPLATE.flatMap((g) => g.lines).map((l) => metricActual(l.metric, [], ref))
    expect(empty.every((v) => v === 0)).toBe(true)

    const moradia = BUDGET_TEMPLATE.flatMap((g) => g.lines).find((l) => l.id === 'c-moradia')!
    const value = metricActual(
      moradia.metric,
      [
        tx({ amount: 1200, category: 'moradia', date: new Date(2026, 5, 5) }),
        tx({ amount: 999, category: 'moradia', date: new Date(2026, 4, 5) }), // outro mês
      ],
      ref,
    )
    expect(value).toBe(1200)
  })

  it('as linhas de renda somam cada receita uma única vez', () => {
    const ref = new Date(2026, 5, 15)
    const renda = BUDGET_TEMPLATE.find((g) => g.id === 'renda')!
    const transactions = [
      tx({ amount: 5000, type: 'income', category: 'salario', date: new Date(2026, 5, 5) }),
      tx({ amount: 300, type: 'income', category: 'outros', date: new Date(2026, 5, 6) }),
      tx({ amount: 50, type: 'income', category: 'investimentos', date: new Date(2026, 5, 7) }),
    ]
    const total = renda.lines.reduce((sum, l) => sum + metricActual(l.metric, transactions, ref), 0)
    expect(total).toBe(5350)
  })

  it('ids únicos', () => {
    const ids = BUDGET_TEMPLATE.flatMap((g) => g.lines.map((l) => l.id))
    expect(BUDGET_LINE_IDS.size).toBe(ids.length)
  })
})

describe('limites por categoria vindos do Orçamento', () => {
  it('usa o valor orçado das linhas de despesa e ignora as vazias e as de renda', () => {
    expect(budgetLimitsByCategory({})).toEqual({})
    expect(budgetLimitsByCategory({ v3: 300, 'c-moradia': 1800, v1: 0, 'r-salario': 5000 })).toEqual({
      lazer: 300,
      moradia: 1800,
    })
  })

  it('migra limites antigos só para linhas ainda vazias', () => {
    const merged = mergeCategoryLimitsIntoBudget(
      { lazer: 250, alimentacao: 900, transporte: -10 },
      { v1: 1200, 'c-moradia': 1800 },
    )
    expect(merged).toEqual({ v1: 1200, 'c-moradia': 1800, v3: 250 })
  })

  it('sem limites antigos, mantém o orçamento como estava', () => {
    const overrides = { v2: 400 }
    expect(mergeCategoryLimitsIntoBudget({}, overrides)).toEqual(overrides)
  })
})

describe('budgetProgress', () => {
  it('lista só despesas orçadas, da mais apertada para a mais folgada', () => {
    const ref = new Date(2026, 5, 15)
    const lines = budgetProgress(
      { v1: 1000, v3: 200, 'r-salario': 5000, v2: 0 },
      [
        tx({ amount: 250, category: 'lazer', date: new Date(2026, 5, 2) }),
        tx({ amount: 400, category: 'alimentacao', date: new Date(2026, 5, 3) }),
        tx({ amount: 900, category: 'alimentacao', date: new Date(2026, 4, 3) }), // outro mês
      ],
      ref,
    )
    expect(lines.map((l) => [l.id, l.actual, l.budgeted])).toEqual([
      ['v3', 250, 200],
      ['v1', 400, 1000],
    ])
    expect(lines[0].share).toBeCloseTo(1.25)
    expect(budgetProgress({}, [], ref)).toEqual([])
  })
})
