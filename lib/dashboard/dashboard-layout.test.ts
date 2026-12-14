import { describe, expect, it } from 'vitest'
import {
  dashboardRows,
  defaultDashboardLayout,
  isDefaultDashboardLayout,
  moveDashboardBlock,
  normalizeDashboardLayout,
  setDashboardBlockHidden,
} from '@/lib/dashboard/dashboard-layout'

describe('dashboard layout', () => {
  it('default keeps the original page order and pairs the small blocks', () => {
    const rows = dashboardRows(defaultDashboardLayout())
    expect(rows.map((r) => r.blocks)).toEqual([
      ['quick-actions'],
      ['summary'],
      ['insights'],
      ['charts'],
      ['goals', 'transactions'],
      ['alerts', 'coach'],
    ])
  })

  it('normalizes saved data: drops unknown and duplicate ids, appends new blocks', () => {
    const l = normalizeDashboardLayout({ order: ['coach', 'bogus', 'coach', 'summary'], hidden: ['x', 'alerts'] })
    expect(l.order.slice(0, 2)).toEqual(['coach', 'summary'])
    expect(l.order).toHaveLength(8)
    expect(new Set(l.order).size).toBe(8)
    expect(l.hidden).toEqual(['alerts'])
    expect(normalizeDashboardLayout(null)).toEqual(defaultDashboardLayout())
  })

  it('hiding removes the block from the rows and a lone half goes full width', () => {
    const l = setDashboardBlockHidden(defaultDashboardLayout(), 'transactions', true)
    expect(dashboardRows(l).map((r) => r.blocks)).toEqual([
      ['quick-actions'],
      ['summary'],
      ['insights'],
      ['charts'],
      ['goals', 'alerts'],
      ['coach'],
    ])
    expect(isDefaultDashboardLayout(l)).toBe(false)
    expect(isDefaultDashboardLayout(setDashboardBlockHidden(l, 'transactions', false))).toBe(true)
  })

  it('moves skip hidden blocks and stop at the edges', () => {
    let l = setDashboardBlockHidden(defaultDashboardLayout(), 'insights', true)
    l = moveDashboardBlock(l, 'charts', -1)
    const visible = l.order.filter((id) => !l.hidden.includes(id))
    expect(visible.slice(0, 3)).toEqual(['quick-actions', 'charts', 'summary'])
    expect(moveDashboardBlock(l, 'quick-actions', -1)).toBe(l)
    expect(moveDashboardBlock(l, 'coach', 1)).toBe(l)
  })
})
