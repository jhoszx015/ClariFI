'use client'

import { useId, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, X } from 'lucide-react'

/**
 * Traço do registrador da landing: uma linha de gastos que a pena desenha da esquerda
 * para a direita, um pico marcado em vermelho como "possível impulso" e, no fim,
 * um trecho tracejado (estimativa). É uma ilustração: os valores não são dados reais.
 */

const W = 1200
const H = 300
const SPIKE_X = 880

/** Série ilustrativa: variação calma, um pico e a volta ao normal. */
const SERIES: [number, number][] = [
  [0, 214], [40, 208], [80, 220], [120, 205], [160, 212], [200, 196], [240, 207],
  [280, 199], [320, 214], [360, 203], [400, 190], [440, 201], [480, 194], [520, 209],
  [560, 197], [600, 188], [640, 199], [680, 192], [720, 204], [760, 195], [800, 201],
  [840, 193], [862, 198], [SPIKE_X, 46], [898, 196], [920, 204], [960, 192],
  [1000, 199], [1040, 190],
]
const PROJECTION: [number, number][] = [
  [1040, 190], [1080, 194], [1120, 186], [1160, 191], [1200, 184],
]

function toPath(points: [number, number][]) {
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' ')
}

const easeOut = [0.16, 1, 0.3, 1] as const
const DRAW_S = 2.1
/** Momento em que a pena passa pelo pico (fração do traço). */
const SPIKE_AT = DRAW_S * (SPIKE_X / 1040) * 0.92

type RecorderTraceProps = {
  /** Começa a desenhar só quando a abertura terminar. */
  play: boolean
}

export function RecorderTrace({ play }: RecorderTraceProps) {
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(false)
  const reasonId = useId()
  const still = reduce || !play

  return (
    <div className="relative h-full w-full">
      {/* A pena revela o traço da esquerda para a direita (clip-path, independe do comprimento do caminho). */}
      <m.svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
        aria-hidden
        initial={reduce ? false : { clipPath: 'inset(-20% 100% -20% 0)' }}
        animate={{ clipPath: still && !reduce ? 'inset(-20% 100% -20% 0)' : 'inset(-20% 0% -20% 0)' }}
        transition={{ duration: DRAW_S * (W / 1040), ease: [0.45, 0.05, 0.35, 1] }}
      >
        <path
          d={toPath(SERIES)}
          fill="none"
          stroke="var(--ink)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={toPath(PROJECTION)}
          fill="none"
          stroke="var(--ink)"
          strokeWidth={1}
          strokeDasharray="5 6"
          vectorEffect="non-scaling-stroke"
          opacity={0.75}
        />
      </m.svg>

      {/* Marca do pico: HTML posicionado em %, para não distorcer com o SVG esticado. */}
      <div
        className="absolute"
        style={{ left: `${(SPIKE_X / W) * 100}%`, top: `${(46 / H) * 100}%` }}
      >
        <m.span
          className="absolute -left-[5px] -top-[5px] block h-2.5 w-2.5 rounded-full bg-signal"
          initial={reduce ? false : { scale: 0, opacity: 0 }}
          animate={{ scale: still && !reduce ? 0 : 1, opacity: still && !reduce ? 0 : 1 }}
          transition={{ duration: 0.45, delay: reduce ? 0 : SPIKE_AT, ease: easeOut }}
          aria-hidden
        />
        {!reduce && play ? (
          <m.span
            className="absolute -left-[5px] -top-[5px] block h-2.5 w-2.5 rounded-full border border-signal"
            initial={{ scale: 1, opacity: 0.9 }}
            animate={{ scale: 3.2, opacity: 0 }}
            transition={{ duration: 1.1, delay: SPIKE_AT + 0.1, ease: 'easeOut' }}
            aria-hidden
          />
        ) : null}

        <m.div
          className="absolute right-4 top-[-0.6rem] w-[min(17rem,62vw)] xl:left-5 xl:right-auto"
          initial={reduce ? false : { opacity: 0, filter: 'blur(3px)' }}
          animate={
            still && !reduce
              ? { opacity: 0, filter: 'blur(3px)' }
              : { opacity: 1, filter: 'blur(0px)' }
          }
          transition={{ duration: 0.55, delay: reduce ? 0 : SPIKE_AT + 0.15, ease: easeOut }}
        >
          <div className="border border-signal/45 bg-background/90 px-3 py-2 font-mono text-[11px] uppercase leading-relaxed tracking-[0.08em] text-foreground backdrop-blur-sm">
            <p className="flex items-center gap-2 text-signal">
              Possível impulso · 23:14
            </p>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls={reasonId}
              className="mt-0.5 inline-flex items-center gap-1 underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-signal focus-visible:outline-2 focus-visible:outline-ring"
            >
              Por que este sinal?
              <ArrowUpRight className="h-3 w-3" aria-hidden />
            </button>
          </div>

          <AnimatePresence>
            {open ? (
              <m.div
                id={reasonId}
                role="region"
                aria-label="Motivos do sinal (exemplo)"
                className="mt-2 border border-foreground/15 bg-popover px-3 py-3 text-[13px] leading-snug text-popover-foreground shadow-[0_10px_30px_-12px_oklch(0_0_0/0.25)]"
                initial={reduce ? false : { opacity: 0, y: -4, clipPath: 'inset(0 0 100% 0)' }}
                animate={{ opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)' }}
                exit={{ opacity: 0, y: -4, clipPath: 'inset(0 0 100% 0)' }}
                transition={{ duration: 0.32, ease: easeOut }}
              >
                <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  <span>Exemplo de explicação</span>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-sm p-0.5 hover:text-foreground"
                    aria-label="Fechar explicação"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </div>
                <ul className="space-y-1.5">
                  <li>Cerca de 3,2× a sua despesa típica.</li>
                  <li>Registrada às 23h, um horário de decisões menos planejadas.</li>
                  <li>Categoria em que você costuma gastar por impulso.</li>
                </ul>
              </m.div>
            ) : null}
          </AnimatePresence>
        </m.div>
      </div>
    </div>
  )
}
