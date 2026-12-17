import { describe, expect, it } from 'vitest'
import {
  applyDashboardPreset,
  dashboardCells,
  defaultDashboardLayout,
  isDefaultDashboardLayout,
  moveDashboardBlock,
  moveDashboardBlockTo,
  normalizeDashboardLayout,
  setDashboardBlockHidden,
  toggleDashboardBlockSize,
  visibleDashboardBlocks,
} from '@/lib/dashboard/dashboard-layout'

const spans = (l: ReturnType<typeof defaultDashboardLayout>) =>
  dashboardCells(l).map((c) => `${c.id}:${c.span}`)

describe('dashboard layout', () => {
  it('default keeps the original page order and pairs the small blocks', () => {
    expect(spans(defaultDashboardLayout())).toEqual([
      'quick-actions:2',
      'summary:2',
      'insights:2',
      'charts:2',
      'goals:1',
      'transactions:1',
      'alerts:1',
      'coach:1',
    ])
  })

  it('normalizes saved data: drops unknown ids, bad sizes, and appends new blocks', () => {
    const l = normalizeDashboardLayout({
      order: ['coach', 'bogus', 'coach', 'summary'],
      hidden: ['x', 'alerts'],
      size: { goals: 'full', summary: 'half', coach: 'giant', transactions: 'half' },
    })
    expect(l.order.slice(0, 2)).toEqual(['coach', 'summary'])
    expect(l.order).toHaveLength(8)
    expect(new Set(l.order).size).toBe(8)
    expect(l.hidden).toEqual(['alerts'])
    expect(l.size).toEqual({ goals: 'full' })
    expect(normalizeDashboardLayout(null)).toEqual(defaultDashboardLayout())
    // layout salvo pela versão anterior (sem `size`) continua válido
    expect(normalizeDashboardLayout({ order: [], hidden: [] })).toEqual(defaultDashboardLayout())
  })

  it('hiding removes the block; a lone half goes full width; showing puts it back at the end', () => {
    const l = setDashboardBlockHidden(defaultDashboardLayout(), 'transactions', true)
    expect(spans(l).slice(4)).toEqual(['goals:1', 'alerts:1', 'coach:2'])
    expect(isDefaultDashboardLayout(l)).toBe(false)
    const back = setDashboardBlockHidden(l, 'transactions', false)
    expect(visibleDashboardBlocks(back).at(-1)).toBe('transactions')
  })

  it('toggles width only for resizable blocks', () => {
    const l = toggleDashboardBlockSize(defaultDashboardLayout(), 'goals')
    expect(spans(l).slice(4, 6)).toEqual(['goals:2', 'transactions:1'])
    expect(toggleDashboardBlockSize(l, 'goals')).toEqual(defaultDashboardLayout())
    expect(toggleDashboardBlockSize(l, 'summary')).toBe(l)
  })

  it('drag moves to the target position in both directions', () => {
    const down = moveDashboardBlockTo(defaultDashboardLayout(), 'summary', 'goals')
    expect(down.order.indexOf('summary')).toBe(down.order.indexOf('goals') + 1)
    const up = moveDashboardBlockTo(defaultDashboardLayout(), 'coach', 'summary')
    expect(up.order.slice(0, 3)).toEqual(['quick-actions', 'coach', 'summary'])
  })

  it('keyboard moves skip hidden blocks and stop at the edges', () => {
    let l = setDashboardBlockHidden(defaultDashboardLayout(), 'insights', true)
    l = moveDashboardBlock(l, 'charts', -1)
    expect(visibleDashboardBlocks(l).slice(0, 3)).toEqual(['quick-actions', 'charts', 'summary'])
    expect(moveDashboardBlock(l, 'quick-actions', -1)).toBe(l)
    expect(moveDashboardBlock(l, 'coach', 1)).toBe(l)
  })

  it('presets show their blocks first and hide the rest', () => {
    const l = applyDashboardPreset('essencial')
    expect(visibleDashboardBlocks(l)).toEqual(['summary', 'insights', 'transactions', 'goals'])
    expect(l.hidden).toHaveLength(4)
    expect(applyDashboardPreset('completo')).toEqual(defaultDashboardLayout())
  })
})
