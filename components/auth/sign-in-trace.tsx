'use client'

import { LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion'

/**
 * Entrada no login: a barra de carregamento corre pela base do cartão e, quando a
 * conta confere, a própria linha sobe e vira o traço do registrador, com o pico do sinal.
 */

const XS = [0, 9, 18, 27, 36, 45, 54, 63, 72, 78, 84, 92, 100]
const YS = [44, 40, 43, 37, 41, 35, 39, 33, 36, 8, 34, 31, 33]
const flat = 'M' + XS.map((x) => `${x} 58`).join(' L')
const trace = 'M' + XS.map((x, i) => `${x} ${YS[i]}`).join(' L')

export function SignInTrace({ name }: { name?: string }) {
  const reduced = useReducedMotion()
  const first = name?.trim().split(' ')[0]
  return (
    <LazyMotion features={domAnimation} strict>
      <m.div
        role="status"
        aria-live="polite"
        className="absolute inset-0 z-20 flex flex-col justify-end overflow-hidden bg-card/95 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25 }}
      >
        <div className="absolute inset-x-8 top-[22%] text-center">
          <m.p
            className="font-display text-3xl tracking-[-0.015em] text-foreground"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduced ? 0 : 0.75, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            {first ? (
              <>
                Bem-vindo de volta, <em>{first}</em>
              </>
            ) : (
              'Bem-vindo de volta'
            )}
          </m.p>
          <m.p
            className="mt-2 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduced ? 0 : 0.95, duration: 0.4 }}
          >
            Abrindo seu registro
          </m.p>
        </div>
        <div className="relative h-[45%] w-full">
          <m.svg
            viewBox="0 0 100 64"
            preserveAspectRatio="none"
            className="h-full w-full"
            aria-hidden
            initial={reduced ? false : { clipPath: 'inset(-20% 100% -20% 0)' }}
            animate={{ clipPath: 'inset(-20% 0% -20% 0)' }}
            transition={{ duration: 0.55, ease: [0.45, 0.05, 0.35, 1] }}
          >
            <m.path
              fill="none"
              stroke="var(--ink)"
              strokeWidth={1.6}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              initial={{ d: reduced ? trace : flat }}
              animate={{ d: trace }}
              transition={{ delay: 0.55, duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            />
          </m.svg>
          {/* Pico do sinal: ponto vermelho com pulso, como na landing */}
          <m.span
            aria-hidden
            className="absolute h-2.5 w-2.5 rounded-full bg-signal"
            style={{ left: '78%', top: `${(8 / 64) * 100}%`, x: '-50%', y: '-50%' }}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: reduced ? 0 : 1.05, type: 'spring', stiffness: 500, damping: 18 }}
          />
        </div>
      </m.div>
    </LazyMotion>
  )
}
