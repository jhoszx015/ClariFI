import { describe, expect, it } from 'vitest'
import { buildCoachRecommendations } from '@/lib/analytics/coach-recommendations'
import { goal, tx } from '@/tests/factories'

const REF = new Date(2026, 5, 15, 12)
const PREV = new Date(2026, 4, 15, 12)

describe('buildCoachRecommendations', () => {
  it('sem lançamentos no mês não inventa recomendações', () => {
    expect(buildCoachRecommendations({ transactions: [], goals: [], categoryLimits: {}, referenceDate: REF })).toEqual([])
  })

  it('gera alertas com os números da conta, ordenados por prioridade', () => {
    const recs = buildCoachRecommendations({
      referenceDate: REF,
      categoryLimits: { lazer: 200 },
      goals: [goal({ name: 'Viagem', targetAmount: 20000, currentAmount: 1000, deadline: new Date(2026, 8, 1), category: 'viagem' })],
      transactions: [
        tx({ amount: 5000, type: 'income', category: 'salario', date: REF }),
        tx({ amount: 300, category: 'lazer', date: REF }),
        tx({ amount: 100, category: 'lazer', date: PREV }),
      ],
    })
    const ids = recs.map((r) => r.id)
    expect(ids[0]).toBe('limit-lazer:2026-06')
    expect(ids[1]).toBe('growth-lazer:2026-06')
    expect(ids[2]).toMatch(/^goal-g\d+:2026-06$/)
    expect(ids[3]).toBe('no-emergency:2026-06')
    expect(recs[0].priority).toBe('high')
    // Intl usa espaço não separável entre "R$" e o valor.
    expect(recs[0].message.replace(/\u00a0/g, ' ')).toContain('R$ 300,00')
    expect(recs[2].message).toContain('3 meses')
  })

  it('aponta despesas acima das receitas e não sugere poupar num mês deficitário', () => {
    const recs = buildCoachRecommendations({
      referenceDate: REF,
      categoryLimits: {},
      goals: [goal({ targetAmount: 1000, deadline: new Date(2027, 0, 1), category: 'emergencia' })],
      transactions: [
        tx({ amount: 1000, type: 'income', date: REF }),
        tx({ amount: 1500, date: REF }),
      ],
    })
    const ids = recs.map((r) => r.id.split(':')[0])
    expect(ids[0]).toBe('over-income')
    expect(ids).not.toContain('low-savings')
  })

  it('ids são estáveis no mês (para "marcar como feito" valer até o mês seguinte)', () => {
    const params = {
      referenceDate: REF,
      categoryLimits: {},
      goals: [],
      transactions: [tx({ amount: 1000, type: 'income' as const, date: REF })],
    }
    const a = buildCoachRecommendations(params).map((r) => r.id)
    const b = buildCoachRecommendations(params).map((r) => r.id)
    expect(a).toEqual(b)
    expect(a).toContain('no-emergency:2026-06')
  })
})
