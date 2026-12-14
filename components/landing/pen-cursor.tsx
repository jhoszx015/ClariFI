'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * Cursor da landing no idioma do registrador: uma mira fina segue o ponteiro e a
 * "pena" deixa um rastro curto de tinta cobalto que some em meio segundo.
 * Só em dispositivos com mouse e sem "reduzir movimento"; caso contrário, nada é montado
 * e o cursor do sistema continua valendo.
 */

const TRAIL_LIFE_MS = 480
const MAX_POINTS = 64
const INTERACTIVE = 'a, button, [role="button"], label, summary, select, [data-cursor="ring"]'
const TEXT_ENTRY = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea, [contenteditable="true"]'

type Point = { x: number; y: number; t: number }

function canUsePenCursor() {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function PenCursor() {
  const [enabled, setEnabled] = useState(false)
  const reticleRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setEnabled(canUsePenCursor())
    update()
    fine.addEventListener('change', update)
    reduce.addEventListener('change', update)
    return () => {
      fine.removeEventListener('change', update)
      reduce.removeEventListener('change', update)
    }
  }, [])

  useEffect(() => {
    if (!enabled) return
    const reticle = reticleRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!reticle || !canvas || !ctx) return

    const root = document.documentElement
    root.classList.add('pen-cursor-active')

    let points: Point[] = []
    let raf = 0
    let ink = getComputedStyle(root).getPropertyValue('--ink').trim() || '#2f45c4'

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(window.innerWidth * dpr)
      canvas.height = Math.round(window.innerHeight * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()

    // A cor da tinta muda com o tema (claro/escuro).
    const themeObserver = new MutationObserver(() => {
      ink = getComputedStyle(root).getPropertyValue('--ink').trim() || ink
    })
    themeObserver.observe(root, { attributes: true, attributeFilter: ['class'] })

    const draw = () => {
      const now = performance.now()
      points = points.filter((p) => now - p.t < TRAIL_LIFE_MS)
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
      ctx.strokeStyle = ink
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1]
        const b = points[i]
        const life = 1 - (now - b.t) / TRAIL_LIFE_MS
        ctx.globalAlpha = Math.max(0, life) * 0.85
        ctx.lineWidth = 0.6 + life * 1.2
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      raf = points.length > 1 ? requestAnimationFrame(draw) : 0
      if (!raf) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      reticle.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`
      reticle.dataset.visible = 'true'

      const target = e.target instanceof Element ? e.target : null
      const overText = !!target?.closest(TEXT_ENTRY)
      reticle.dataset.mode = overText ? 'text' : target?.closest(INTERACTIVE) ? 'ring' : 'cross'

      points.push({ x: e.clientX, y: e.clientY, t: performance.now() })
      if (points.length > MAX_POINTS) points.shift()
      if (!raf) raf = requestAnimationFrame(draw)
    }
    const onDown = () => {
      reticle.dataset.pressed = 'true'
    }
    const onUp = () => {
      delete reticle.dataset.pressed
    }
    const onLeave = (e: MouseEvent) => {
      if (!e.relatedTarget) {
        reticle.dataset.visible = 'false'
        points = []
      }
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })
    document.addEventListener('mouseout', onLeave)
    window.addEventListener('resize', resize)

    return () => {
      root.classList.remove('pen-cursor-active')
      themeObserver.disconnect()
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      document.removeEventListener('mouseout', onLeave)
      window.removeEventListener('resize', resize)
    }
  }, [enabled])

  if (!enabled) return null

  return (
    <>
      <canvas ref={canvasRef} className="pen-cursor-trail" aria-hidden />
      <div ref={reticleRef} className="pen-cursor" data-mode="cross" data-visible="false" aria-hidden>
        <span className="pen-cursor__h" />
        <span className="pen-cursor__v" />
        <span className="pen-cursor__ring" />
        <span className="pen-cursor__dot" />
      </div>
    </>
  )
}
