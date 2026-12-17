import { describe, expect, it } from 'vitest'
import {
  applyDashboardPreset,
  dashboardCells,
  defaultDashboardLayout,
  isDefaultDashboardLayout,
  moveDashboardBlock,
  moveDashboardBlockTo,
  nearestBlockWidth,
  normalizeDashboardLayout,
  setDashboardBlockHeight,
  setDashboardBlockHidden,
  setDashboardBlockWidth,
  stepDashboardBlockHeight,
  stepDashboardBlockWidth,
  visibleDashboardBlocks,
} from '@/lib/dashboard/dashboard-layout'

const cells = (l: ReturnType<typeof defaultDashboardLayout>) =>
  dashboardCells(l).map((c) => `${c.id}:${c.width}`)

describe('dashboard layout', () => {
  it('padrão: a ordem original, os pequenos lado a lado e os opcionais fora do painel', () => {
    expect(cells(defaultDashboardLayout())).toEqual([
      'quick-actions:6',
      'summary:6',
      'insights:6',
      'charts:6',
      'goals:3',
      'transactions:3',
      'alerts:3',
      'coach:3',
    ])
    expect(defaultDashboardLayout().hidden).toEqual(['budget', 'card', 'investments'])
  })

  it('converte o formato antigo (half/full) e mantém o que já estava escondido', () => {
    const l = normalizeDashboardLayout({
      order: ['coach', 'bogus', 'coach', 'summary'],
      hidden: ['x', 'alerts'],
      size: { goals: 'full', summary: 'half', coach: 'giant', transactions: 'half' },
    })
    expect(l.order.slice(0, 2)).toEqual(['coach', 'summary'])
    expect(new Set(l.order).size).toBe(l.order.length)
    // blocos novos entram no fim; os opcionais, escondidos
    expect(l.hidden).toEqual(['alerts', 'budget', 'card', 'investments'])
    // summary não aceita meia largura; coach e transactions ficavam sem par e ocupavam a linha
    expect(l.width).toEqual({ goals: 6, coach: 6, transactions: 6 })
    expect(l.height).toEqual({})
    expect(normalizeDashboardLayout(null)).toEqual(defaultDashboardLayout())
    expect(normalizeDashboardLayout({ order: [], hidden: [] })).toEqual(defaultDashboardLayout())
  })

  it('na conversão, metades em par continuam lado a lado', () => {
    const l = normalizeDashboardLayout({ order: [], hidden: ['coach'], size: {} })
    // goals + transactions em par; alerts ficou sem par
    expect(dashboardCells(l).slice(-3).map((c) => `${c.id}:${c.width}`)).toEqual([
      'goals:3',
      'transactions:3',
      'alerts:6',
    ])
    expect(normalizeDashboardLayout({ order: [], hidden: [], size: {} })).toEqual(defaultDashboardLayout())
  })

  it('um layout já no formato novo continua igual, inclusive opcionais que a pessoa mostrou', () => {
    let l = setDashboardBlockHidden(defaultDashboardLayout(), 'budget', false)
    l = setDashboardBlockWidth(l, 'budget', 2)
    l = setDashboardBlockHeight(l, 'summary', 'tall')
    expect(normalizeDashboardLayout(JSON.parse(JSON.stringify(l)))).toEqual(l)
    expect(visibleDashboardBlocks(l).at(-1)).toBe('budget')
  })

  it('descarta larguras e alturas que o bloco não aceita', () => {
    const l = normalizeDashboardLayout({
      order: [],
      hidden: [],
      width: { summary: 2, goals: 4, coach: 5, alerts: 3 },
      height: { summary: 'tall', goals: 'tall', charts: 'giant' },
    })
    expect(l.width).toEqual({ goals: 4 })
    expect(l.height).toEqual({ summary: 'tall' })
    expect(setDashboardBlockWidth(defaultDashboardLayout(), 'summary', 3)).toEqual(defaultDashboardLayout())
    expect(setDashboardBlockHeight(defaultDashboardLayout(), 'goals', 'tall')).toEqual(defaultDashboardLayout())
  })

  it('a alça encaixa na largura permitida mais próxima', () => {
    expect(nearestBlockWidth('goals', 2.4)).toBe(2)
    expect(nearestBlockWidth('goals', 3.6)).toBe(4)
    expect(nearestBlockWidth('goals', 5.2)).toBe(6)
    expect(nearestBlockWidth('summary', 2)).toBe(4)
  })

  it('o teclado anda pelas larguras e alturas e para nas pontas', () => {
    let l = stepDashboardBlockWidth(defaultDashboardLayout(), 'goals', 1)
    expect(l.width).toEqual({ goals: 4 })
    l = stepDashboardBlockWidth(stepDashboardBlockWidth(l, 'goals', -1), 'goals', -1)
    expect(l.width).toEqual({ goals: 2 })
    expect(stepDashboardBlockWidth(l, 'goals', -1)).toBe(l)
    expect(stepDashboardBlockWidth(defaultDashboardLayout(), 'summary', 1)).toEqual(defaultDashboardLayout())
    const tall = stepDashboardBlockHeight(defaultDashboardLayout(), 'summary', 1)
    expect(tall.height).toEqual({ summary: 'tall' })
    expect(stepDashboardBlockHeight(tall, 'summary', 1)).toBe(tall)
  })

  it('esconder tira o bloco; mostrar coloca de volta no fim; o padrão é reconhecido', () => {
    const l = setDashboardBlockHidden(defaultDashboardLayout(), 'transactions', true)
    expect(visibleDashboardBlocks(l)).not.toContain('transactions')
    expect(isDefaultDashboardLayout(l)).toBe(false)
    const back = setDashboardBlockHidden(l, 'transactions', false)
    expect(visibleDashboardBlocks(back).at(-1)).toBe('transactions')
    // mostrar e esconder de novo um opcional volta ao padrão
    const again = setDashboardBlockHidden(setDashboardBlockHidden(defaultDashboardLayout(), 'card', false), 'card', true)
    expect(isDefaultDashboardLayout(again)).toBe(true)
  })

  it('arrastar leva ao lugar do alvo nos dois sentidos', () => {
    const down = moveDashboardBlockTo(defaultDashboardLayout(), 'summary', 'goals')
    expect(down.order.indexOf('summary')).toBe(down.order.indexOf('goals') + 1)
    const up = moveDashboardBlockTo(defaultDashboardLayout(), 'coach', 'summary')
    expect(up.order.slice(0, 3)).toEqual(['quick-actions', 'coach', 'summary'])
  })

  it('as setas pulam blocos escondidos e param nas pontas', () => {
    let l = setDashboardBlockHidden(defaultDashboardLayout(), 'insights', true)
    l = moveDashboardBlock(l, 'charts', -1)
    expect(visibleDashboardBlocks(l).slice(0, 3)).toEqual(['quick-actions', 'charts', 'summary'])
    expect(moveDashboardBlock(l, 'quick-actions', -1)).toBe(l)
    expect(moveDashboardBlock(l, 'coach', 1)).toBe(l)
  })

  it('modelos mostram seus blocos primeiro e escondem o resto', () => {
    const l = applyDashboardPreset('essencial')
    expect(visibleDashboardBlocks(l)).toEqual(['summary', 'insights', 'transactions', 'goals'])
    expect(l.hidden).toHaveLength(7)
    expect(isDefaultDashboardLayout(applyDashboardPreset('completo'))).toBe(true)
  })
})
