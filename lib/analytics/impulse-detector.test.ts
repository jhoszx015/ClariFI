import { describe, expect, it } from 'vitest'
import {
  assessImpulse,
  IMPULSE_MIN_EXPENSE_HISTORY,
  impulseFields,
  reassessAllImpulses,
} from '@/lib/analytics/impulse-detector'
import { tx } from '@/tests/factories'

/** Histórico "normal": despesas de R$ 100 em várias categorias, ao meio-dia. */
function history(count = IMPULSE_MIN_EXPENSE_HISTORY) {
  return Array.from({ length: count }, (_, i) =>
    tx({
      amount: 100,
      category: (['lazer', 'transporte', 'moradia'] as const)[i % 3],
      date: new Date(2026, 5, 1 + (i % 20), 12),
    }),
  )
}

describe('assessImpulse', () => {
  it('não opina sem histórico mínimo, mesmo para valores altos', () => {
    const big = tx({ amount: 5000, category: 'compras', date: new Date(2026, 5, 20, 23, 30) })
    const r = assessImpulse(big, [...history(IMPULSE_MIN_EXPENSE_HISTORY - 1), big])
    expect(r.status).toBe('insufficient_history')
    expect(r.isImpulsive).toBe(false)
  })

  it('não avalia receitas', () => {
    const income = tx({ amount: 9000, type: 'income', date: new Date(2026, 5, 5) })
    expect(assessImpulse(income, [...history(), income]).status).toBe('insufficient_history')
  })

  it('sinaliza compra muito acima do padrão da pessoa e explica cada fator', () => {
    const big = tx({ amount: 900, category: 'lazer', date: new Date(2026, 5, 20, 23, 30) })
    const r = assessImpulse(big, [...history(), big])
    expect(r.status).toBe('evaluated')
    expect(r.isImpulsive).toBe(true)
    const ids = r.factors.map((f) => f.id)
    expect(ids).toEqual(['above_category_average', 'above_typical_expense', 'impulse_prone_category', 'late_night'])
    expect(r.score).toBe(80)
    expect(r.factors[0].label).toContain('acima da sua média em Lazer')
  })

  it('categoria propensa sozinha não basta para sinalizar', () => {
    const normal = tx({ amount: 110, category: 'lazer', date: new Date(2026, 5, 20, 12) })
    const r = assessImpulse(normal, [...history(), normal])
    expect(r.isImpulsive).toBe(false)
    expect(r.score).toBe(10)
  })

  it('usa a fatia das receitas do mesmo mês', () => {
    const income = tx({ amount: 2000, type: 'income', category: 'salario', date: new Date(2026, 5, 5) })
    const big = tx({ amount: 400, category: 'saude', date: new Date(2026, 5, 20, 12) })
    const r = assessImpulse(big, [...history(), income, big])
    expect(r.factors.map((f) => f.id)).toEqual(['above_typical_expense', 'income_share'])
    expect(r.isImpulsive).toBe(true)
  })

  it('o horário padrão do formulário (meio-dia) não conta como horário atípico', () => {
    const t = tx({ amount: 100, category: 'outros', date: new Date(2026, 5, 20, 12) })
    expect(assessImpulse(t, [...history(), t]).factors).toEqual([])
  })
})

describe('impulseFields / reassessAllImpulses', () => {
  it('limpa sinais antigos sem explicação quando a regra nova não sinaliza', () => {
    const old = tx({ amount: 600, category: 'compras', date: new Date(2026, 5, 3), isImpulsive: true, impulsiveScore: 45 })
    const [r] = reassessAllImpulses([old])
    expect(r.isImpulsive).toBeUndefined()
    expect(r.impulsiveScore).toBeUndefined()
  })

  it('guarda score e fatores quando sinaliza', () => {
    const big = tx({ amount: 900, category: 'lazer', date: new Date(2026, 5, 20, 23, 30) })
    const fields = impulseFields(assessImpulse(big, [...history(), big]))
    expect(fields.isImpulsive).toBe(true)
    expect(fields.impulseFactors?.length).toBe(4)
  })
})
