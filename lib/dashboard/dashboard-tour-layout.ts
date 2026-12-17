/** Geometria do tutorial do painel: onde fica o destaque, quanto rolar e onde pôr o cartão. Funções puras. */

export const TOUR_VIEWPORT_PAD = 16
export const TOUR_COACH_WIDTH = 400
export const TOUR_COACH_ESTIMATE_H = 230
export const TOUR_COACH_GAP = 12

export type TourRect = {
  top: number
  left: number
  width: number
  height: number
}

export type TourViewport = { w: number; h: number }

export type CoachDock = 'bottom' | 'top' | 'beside'

export type CoachLayout = {
  top: number
  left: number
  width: number
  dock: CoachDock
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

/** Dois retângulos se encostam (a menos de `gap` px um do outro). */
export function rectsOverlap(a: TourRect, b: TourRect, gap = TOUR_COACH_GAP): boolean {
  return !(
    a.top + a.height + gap <= b.top ||
    b.top + b.height + gap <= a.top ||
    a.left + a.width + gap <= b.left ||
    b.left + b.width + gap <= a.left
  )
}

export function padRect(rect: TourRect, pad: number): TourRect {
  return {
    top: rect.top - pad,
    left: rect.left - pad,
    width: rect.width + pad * 2,
    height: rect.height + pad * 2,
  }
}

/** Corta o retângulo nas bordas da tela. */
export function clipRect(rect: TourRect, vp: TourViewport): TourRect {
  const top = clamp(rect.top, 0, vp.h)
  const left = clamp(rect.left, 0, vp.w)
  const bottom = clamp(rect.top + rect.height, 0, vp.h)
  const right = clamp(rect.left + rect.width, 0, vp.w)
  return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }
}

export function lerpRect(a: TourRect, b: TourRect, t: number): TourRect {
  const mix = (x: number, y: number) => x + (y - x) * t
  return {
    top: mix(a.top, b.top),
    left: mix(a.left, b.left),
    width: mix(a.width, b.width),
    height: mix(a.height, b.height),
  }
}

/**
 * Quanto rolar (positivo = para baixo) para o alvo ficar visível e acima do cartão no rodapé.
 * `visibleTop` é onde a área que rola começa (abaixo do cabeçalho fixo, por exemplo).
 * Alvo mais alto que o espaço livre fica alinhado pelo topo.
 */
export function spotlightScrollDelta(
  rect: TourRect,
  vp: TourViewport,
  coachHeight: number,
  visibleTop = TOUR_VIEWPORT_PAD,
): number {
  const zoneTop = vp.h - coachHeight - TOUR_VIEWPORT_PAD - TOUR_COACH_GAP
  const bottom = rect.top + rect.height
  if (rect.top < visibleTop) return rect.top - visibleTop
  if (bottom > zoneTop) return Math.min(bottom - zoneTop, rect.top - visibleTop)
  return 0
}

/**
 * O cartão fica no rodapé, centralizado. Se cobrir o destaque (um botão fixo no canto de baixo,
 * por exemplo), tenta o topo e depois o lado livre do destaque. Sem opção livre, volta ao rodapé.
 */
export function computeCoachLayout(
  spot: TourRect | null,
  coachHeight: number,
  vp: TourViewport,
): CoachLayout {
  const pad = TOUR_VIEWPORT_PAD
  const width = Math.max(0, Math.min(TOUR_COACH_WIDTH, vp.w - pad * 2))
  const centered = clamp((vp.w - width) / 2, pad, Math.max(pad, vp.w - width - pad))
  const bottom: CoachLayout = {
    top: Math.max(pad, vp.h - coachHeight - pad),
    left: centered,
    width,
    dock: 'bottom',
  }
  if (!spot) return bottom

  const free = (c: CoachLayout) =>
    !rectsOverlap(spot, { top: c.top, left: c.left, width: c.width, height: coachHeight })

  if (free(bottom)) return bottom

  const top: CoachLayout = { ...bottom, top: pad, dock: 'top' }
  if (free(top)) return top

  const onLeftHalf = spot.left + spot.width / 2 < vp.w / 2
  const besideLeft = onLeftHalf
    ? spot.left + spot.width + TOUR_COACH_GAP
    : spot.left - TOUR_COACH_GAP - width
  if (besideLeft >= pad && besideLeft + width <= vp.w - pad) {
    const beside: CoachLayout = { ...bottom, left: besideLeft, dock: 'beside' }
    if (free(beside)) return beside
  }

  return bottom
}
