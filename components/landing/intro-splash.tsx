'use client'

import { useEffect, useState } from 'react'
import { m, useReducedMotion } from 'framer-motion'

/** Nome em serifa + traço da pena atravessando a tela + fade (~1,8s total). */
const DRAW_S = 0.95
const HOLD_MS = 420
const FADE_OUT_S = 0.45
const easeOut = [0.16, 1, 0.3, 1] as const

type IntroSplashProps = {
  onComplete: () => void
}

export function IntroSplash({ onComplete }: IntroSplashProps) {
  const reduceMotion = useReducedMotion()
  const [fadeOut, setFadeOut] = useState(false)

  useEffect(() => {
    if (reduceMotion) {
      onComplete()
      return
    }
    const startFade = window.setTimeout(() => setFadeOut(true), Math.round(DRAW_S * 1000) + HOLD_MS)
    const finish = window.setTimeout(
      () => onComplete(),
      Math.round(DRAW_S * 1000) + HOLD_MS + Math.round(FADE_OUT_S * 1000) + 40,
    )
    return () => {
      window.clearTimeout(startFade)
      window.clearTimeout(finish)
    }
  }, [onComplete, reduceMotion])

  if (reduceMotion) return null

  return (
    <m.div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-[oklch(0.175_0.004_265)] text-[oklch(0.935_0.004_95)]"
      initial={false}
      animate={{ opacity: fadeOut ? 0 : 1 }}
      transition={{ duration: FADE_OUT_S, ease: [0.4, 0, 0.2, 1] }}
      aria-hidden
    >
      <div className="chart-ground opacity-60" />

      <m.svg
        viewBox="0 0 1200 200"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 top-1/2 h-40 w-full -translate-y-1/2"
        initial={{ clipPath: 'inset(-20% 100% -20% 0)' }}
        animate={{ clipPath: 'inset(-20% 0% -20% 0)' }}
        transition={{ duration: DRAW_S, ease: [0.45, 0.05, 0.35, 1] }}
      >
        <path
          d="M0 120 L180 116 L300 124 L420 112 L520 118 L600 114 L700 110 L780 116 L880 112 L900 34 L924 118 L1020 112 L1200 116"
          fill="none"
          stroke="oklch(0.7 0.13 266)"
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
      </m.svg>

      <m.div
        className="relative text-center"
        initial={{ opacity: 0, y: 10, filter: 'blur(8px)' }}
        animate={{
          opacity: fadeOut ? 0 : 1,
          y: fadeOut ? -6 : 0,
          filter: fadeOut ? 'blur(4px)' : 'blur(0px)',
        }}
        transition={{ duration: fadeOut ? FADE_OUT_S : 0.8, ease: easeOut }}
      >
        <p className="font-display text-6xl leading-none tracking-[-0.02em] sm:text-7xl">
          Clari<span className="italic">FI</span>
        </p>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.24em] text-[oklch(0.7_0.008_265)]">
          Finanças com comportamento
        </p>
      </m.div>
    </m.div>
  )
}
