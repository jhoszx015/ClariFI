'use client'

import { useEffect, useRef, useState, useSyncExternalStore, type ReactElement } from 'react'
import { ResponsiveContainer } from 'recharts'

/**
 * Palco dos gráficos: o Recharts só é montado quando o gráfico entra na tela, para a
 * animação de entrada (a pena traçando a linha, as barras crescendo) acontecer à vista
 * do usuário, e não fora da tela no carregamento. Sem IntersectionObserver, monta na hora.
 */

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)'

function subscribeReduced(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

/** Duração e ritmo comuns a todos os gráficos; `order` escalona séries/sobreposições. */
export function useChartMotion() {
  const reduced = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED_QUERY).matches,
    () => false,
  )
  return (order = 0, duration = 1100) =>
    reduced
      ? ({ isAnimationActive: false } as const)
      : ({
          isAnimationActive: true,
          animationBegin: 120 + order * 260,
          animationDuration: duration,
          animationEasing: 'ease-in-out',
        } as const)
}

export function ChartStage({ children }: { children: ReactElement }) {
  const ref = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      const t = window.setTimeout(() => setInView(true), 0)
      return () => window.clearTimeout(t)
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true)
          io.disconnect()
        }
      },
      { threshold: 0.3 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div ref={ref} className="h-full w-full">
      {inView ? (
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      ) : null}
    </div>
  )
}
