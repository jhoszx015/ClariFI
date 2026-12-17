import { describe, expect, it } from 'vitest'

import {
  TOUR_COACH_GAP,
  TOUR_VIEWPORT_PAD,
  clipRect,
  computeCoachLayout,
  lerpRect,
  spotlightScrollDelta,
} from './dashboard-tour-layout'
import { DASHBOARD_TOUR_STEPS } from './dashboard-tour-steps'

const desktop = { w: 1440, h: 900 }
const phone = { w: 375, h: 812 }
const COACH_H = 230

describe('posição do cartão do tutorial', () => {
  it('fica no rodapé, centralizado, quando não cobre o destaque', () => {
    const c = computeCoachLayout({ top: 120, left: 300, width: 600, height: 200 }, COACH_H, desktop)
    expect(c.dock).toBe('bottom')
    expect(c.left).toBe((desktop.w - 400) / 2)
    expect(c.top).toBe(desktop.h - COACH_H - TOUR_VIEWPORT_PAD)
  })

  it('sobe para o topo quando o destaque é o botão fixo no canto de baixo do celular', () => {
    const fab = { top: 748, left: 226, width: 137, height: 52 }
    const c = computeCoachLayout(fab, COACH_H, phone)
    expect(c.dock).toBe('top')
    expect(c.top).toBe(TOUR_VIEWPORT_PAD)
  })

  it('no computador, o mesmo botão no canto não empurra o cartão', () => {
    const fab = { top: 836, left: 1290, width: 136, height: 52 }
    expect(computeCoachLayout(fab, COACH_H, desktop).dock).toBe('bottom')
  })

  it('vai para o lado livre quando o destaque ocupa a altura toda (menu lateral numa tela estreita)', () => {
    const sidebar = { top: 4, left: 4, width: 264, height: 792 }
    const c = computeCoachLayout(sidebar, COACH_H, { w: 900, h: 800 })
    expect(c.dock).toBe('beside')
    expect(c.left).toBe(4 + 264 + TOUR_COACH_GAP)
  })

  it('sem lugar livre, volta ao rodapé', () => {
    const everything = { top: 0, left: 0, width: 375, height: 812 }
    expect(computeCoachLayout(everything, COACH_H, phone).dock).toBe('bottom')
  })

  it('o cartão nunca passa da largura da tela', () => {
    const c = computeCoachLayout(null, COACH_H, { w: 320, h: 640 })
    expect(c.width).toBe(320 - TOUR_VIEWPORT_PAD * 2)
    expect(c.left).toBe(TOUR_VIEWPORT_PAD)
  })
})

describe('rolagem até o destaque', () => {
  it('não rola quando o alvo já está visível acima do cartão', () => {
    expect(spotlightScrollDelta({ top: 100, left: 0, width: 300, height: 200 }, desktop, COACH_H)).toBe(0)
  })

  it('desce o necessário para o alvo terminar acima do cartão', () => {
    const zoneTop = desktop.h - COACH_H - TOUR_VIEWPORT_PAD - TOUR_COACH_GAP
    const rect = { top: 700, left: 0, width: 300, height: 120 }
    expect(spotlightScrollDelta(rect, desktop, COACH_H)).toBe(700 + 120 - zoneTop)
  })

  it('alvo mais alto que o espaço fica alinhado pelo topo', () => {
    const rect = { top: 300, left: 0, width: 300, height: 900 }
    expect(spotlightScrollDelta(rect, desktop, COACH_H)).toBe(300 - TOUR_VIEWPORT_PAD)
  })

  it('conta o topo da área que rola: alvo escondido atrás do cabeçalho volta para baixo dele', () => {
    const headerBottom = 72
    expect(spotlightScrollDelta({ top: 20, left: 0, width: 140, height: 40 }, desktop, COACH_H, headerBottom)).toBe(
      20 - headerBottom,
    )
  })

  it('sobe quando o alvo está acima da tela', () => {
    expect(spotlightScrollDelta({ top: -240, left: 0, width: 300, height: 100 }, desktop, COACH_H)).toBe(
      -240 - TOUR_VIEWPORT_PAD,
    )
  })
})

describe('retângulos', () => {
  it('corta nas bordas da tela', () => {
    expect(clipRect({ top: -10, left: 1400, width: 100, height: 50 }, desktop)).toEqual({
      top: 0,
      left: 1400,
      width: 40,
      height: 40,
    })
  })

  it('interpola entre dois destaques', () => {
    const a = { top: 0, left: 0, width: 100, height: 100 }
    const b = { top: 100, left: 200, width: 300, height: 50 }
    expect(lerpRect(a, b, 0.5)).toEqual({ top: 50, left: 100, width: 200, height: 75 })
  })
})

describe('passos do tutorial', () => {
  it('são curtos, com ids e alvos únicos', () => {
    expect(DASHBOARD_TOUR_STEPS.length).toBeLessThanOrEqual(6)
    expect(new Set(DASHBOARD_TOUR_STEPS.map((s) => s.id)).size).toBe(DASHBOARD_TOUR_STEPS.length)
    expect(new Set(DASHBOARD_TOUR_STEPS.map((s) => s.target)).size).toBe(DASHBOARD_TOUR_STEPS.length)
    for (const s of DASHBOARD_TOUR_STEPS) {
      expect(s.body.length).toBeLessThanOrEqual(110)
      if (s.fallbackBody) expect(s.fallbackBody.length).toBeLessThanOrEqual(110)
    }
  })

  it('tem pelo menos um passo prático', () => {
    expect(DASHBOARD_TOUR_STEPS.some((s) => s.action)).toBe(true)
  })
})
