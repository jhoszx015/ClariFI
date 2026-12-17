import { describe, expect, it } from 'vitest'
import { monthDelta, monthSeries } from './month-series'

const now = new Date(2026, 11, 17) // 17 dez 2026

describe('monthSeries', () => {
  it('soma receitas e despesas por mês e deixa meses vazios em zero', () => {
    const pts = monthSeries(
      [
        { date: new Date(2026, 11, 2), type: 'income', amount: 5000 },
        { date: new Date(2026, 11, 5), type: 'expense', amount: 1200.5 },
        { date: new Date(2026, 10, 20), type: 'expense', amount: 800 },
        { date: new Date(2025, 11, 20), type: 'expense', amount: 999 }, // fora da janela
      ] as never,
      [],
      now,
    )
    expect(pts.map((p) => p.key)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'])
    expect(pts[5]).toMatchObject({ income: 5000, expenses: 1200.5, savings: 3799.5 })
    expect(pts[4]).toMatchObject({ income: 0, expenses: 800, savings: -800 })
    expect(pts[0]).toMatchObject({ income: 0, expenses: 0, savings: 0 })
    expect(pts[5].label).toBe('dez')
  })

  it('alinha o patrimônio pela direita e marca ausência como null', () => {
    const pts = monthSeries([], [100, 200, 300], now)
    expect(pts.map((p) => p.patrimony)).toEqual([null, null, null, 100, 200, 300])
  })
})

describe('monthDelta', () => {
  it('compara o mês atual com o anterior', () => {
    const pts = monthSeries(
      [
        { date: new Date(2026, 11, 2), type: 'expense', amount: 900 },
        { date: new Date(2026, 10, 2), type: 'expense', amount: 1000 },
      ] as never,
      [],
      now,
    )
    expect(monthDelta(pts, 'expenses')).toBeCloseTo(-10)
  })

  it('não inventa variação sem base no mês anterior', () => {
    const pts = monthSeries([{ date: new Date(2026, 11, 2), type: 'income', amount: 10 }] as never, [], now)
    expect(monthDelta(pts, 'income')).toBeNull()
    expect(monthDelta(pts, 'patrimony')).toBeNull()
  })
})
