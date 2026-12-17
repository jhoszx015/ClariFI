import { describe, expect, it } from 'vitest'
import { investmentAllocation, monthlyInvestmentContributions } from '@/lib/analytics/investments'
import { tx } from '@/tests/factories'

describe('investmentAllocation', () => {
  it('distribui pelo valor cadastrado, maior primeiro, ignorando dívidas e itens zerados', () => {
    const slices = investmentAllocation([
      { id: 'a', name: 'Tesouro Selic', amount: 3000 },
      { id: 'b', name: 'CDB', amount: 1000 },
      { id: 'c', name: 'Empréstimo', amount: 500, kind: 'liability' },
      { id: 'd', name: 'Vazio', amount: 0 },
    ])
    expect(slices.map((s) => s.id)).toEqual(['a', 'b'])
    expect(slices[0].share).toBeCloseTo(0.75)
    expect(slices[1].share).toBeCloseTo(0.25)
  })

  it('sem aplicações, não inventa distribuição', () => {
    expect(investmentAllocation([])).toEqual([])
  })
})

describe('monthlyInvestmentContributions', () => {
  const NOW = new Date(2026, 11, 15)

  it('soma só despesas na categoria Investimentos, mês a mês', () => {
    const points = monthlyInvestmentContributions(
      [
        tx({ amount: 500, category: 'investimentos', date: new Date(2026, 11, 2) }),
        tx({ amount: 250.5, category: 'investimentos', date: new Date(2026, 11, 10) }),
        tx({ amount: 300, category: 'investimentos', date: new Date(2026, 9, 5) }),
        tx({ amount: 900, category: 'investimentos', type: 'income', date: new Date(2026, 11, 5) }),
        tx({ amount: 80, category: 'lazer', date: new Date(2026, 11, 5) }),
        tx({ amount: 700, category: 'investimentos', date: new Date(2026, 3, 5) }),
      ],
      NOW,
    )
    expect(points).toHaveLength(6)
    expect(points[0].key).toBe('2026-07')
    expect(points[5]).toMatchObject({ key: '2026-12', label: 'dez', amount: 750.5 })
    expect(points[3]).toMatchObject({ key: '2026-10', amount: 300 })
    expect(points.reduce((s, p) => s + p.amount, 0)).toBe(1050.5)
  })
})
