import { describe, expect, it } from 'vitest'
import { parseSidebarPrefs, withGroupOpen } from './sidebar-prefs'

describe('parseSidebarPrefs', () => {
  it('volta ao padrão quando não há nada salvo ou o valor está corrompido', () => {
    const padrao = { collapsed: false, closedGroups: [] }
    expect(parseSidebarPrefs(null)).toEqual(padrao)
    expect(parseSidebarPrefs('{quebrado')).toEqual(padrao)
    expect(parseSidebarPrefs('"texto"')).toEqual(padrao)
    expect(parseSidebarPrefs('null')).toEqual(padrao)
  })

  it('aceita só valores válidos', () => {
    expect(
      parseSidebarPrefs(JSON.stringify({ collapsed: 'sim', closedGroups: ['dinheiro', 3, 'dinheiro'] })),
    ).toEqual({ collapsed: false, closedGroups: ['dinheiro'] })
    expect(parseSidebarPrefs(JSON.stringify({ collapsed: true, closedGroups: 'x' }))).toEqual({
      collapsed: true,
      closedGroups: [],
    })
  })
})

describe('withGroupOpen', () => {
  it('fecha e reabre um grupo sem duplicar', () => {
    const base = { collapsed: true, closedGroups: ['principal'] }
    const fechado = withGroupOpen(withGroupOpen(base, 'dinheiro', false), 'dinheiro', false)
    expect(fechado).toEqual({ collapsed: true, closedGroups: ['principal', 'dinheiro'] })
    expect(withGroupOpen(fechado, 'principal', true)).toEqual({
      collapsed: true,
      closedGroups: ['dinheiro'],
    })
  })
})
