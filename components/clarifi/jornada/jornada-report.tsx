'use client'

import { useEffect, useRef } from 'react'
import { LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion'
import { Check, Lock, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { JornadaChart } from '@/components/clarifi/jornada/jornada-chart'
import { ACHIEVEMENTS, brl, journeyReport, netWorth } from '@/lib/jornada/engine'
import type { JourneyState } from '@/lib/jornada/types'
import type { UserJourneys } from '@/lib/store/jornada-store'
import { cn } from '@/lib/utils'

const EASE_OUT = [0.16, 1, 0.3, 1] as const

/** Relatório final: o resultado, a linha do patrimônio, o que deu certo e onde escorregou. */
export function JornadaReport({
  journey,
  record,
  onReplay,
  onNewGoal,
}: {
  journey: JourneyState
  record: UserJourneys
  onReplay: () => void
  onNewGoal: () => void
}) {
  const reduce = useReducedMotion()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const nw = netWorth(journey)
  const report = journeyReport(journey)
  const t = journey.totals
  const share = Math.max(0, Math.round((nw / journey.goal) * 100))

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [])

  const headline =
    journey.outcome === 'goal'
      ? 'Objetivo alcançado'
      : journey.outcome === 'sufoco'
        ? 'A jornada acabou no vermelho'
        : 'O prazo acabou'
  const detail =
    journey.outcome === 'goal'
      ? `${brl(journey.goal)} em ${journey.month} de ${journey.months} meses${journey.goalLabel ? `, para ${journey.goalLabel.toLowerCase()}` : ''}.`
      : journey.outcome === 'sufoco'
        ? 'Três meses seguidos no cheque especial. Na vida real, é assim que a dívida vira bola de neve.'
        : `Você chegou a ${brl(nw)}, ${share}% do objetivo de ${brl(journey.goal)}.`

  return (
    <LazyMotion features={domAnimation} strict>
      <m.div
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE_OUT }}
        className="space-y-6"
      >
        <section className="rounded-xl border border-border/70 bg-card p-6 shadow-sm md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-xl">
              <h2
                ref={headingRef}
                tabIndex={-1}
                className="font-display text-3xl font-normal tracking-[-0.015em] outline-none md:text-4xl"
              >
                {headline}
              </h2>
              <p className="mt-2 text-[15px] text-muted-foreground">{detail}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={onReplay} className="gap-2">
                <RotateCcw className="h-4 w-4" />
                Jogar de novo
              </Button>
              <Button variant="outline" onClick={onNewGoal}>
                Mudar o objetivo
              </Button>
            </div>
          </div>
          <div className="mt-6">
            <JornadaChart journey={journey} height={240} />
          </div>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          <ReportList title="O que deu certo" items={report.good} empty="Desta vez, pouca coisa ajudou. Vale tentar outra estratégia." />
          <ReportList title="Onde escorregou" items={report.slips} empty="Nenhum escorregão que pesou no resultado." />
        </div>

        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section className="rounded-xl border border-border/60 bg-card p-6 shadow-sm">
            <h3 className="font-display text-xl font-normal tracking-[-0.01em]">Conquistas</h3>
            <ul className="mt-3 space-y-2.5">
              {ACHIEVEMENTS.map((a) => {
                const earned = journey.achievements.includes(a.id)
                return (
                  <li key={a.id} className={cn('flex items-start gap-3 text-sm', !earned && 'text-muted-foreground')}>
                    <span
                      className={cn(
                        'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                        earned ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                      )}
                    >
                      {earned ? <Check className="h-3 w-3" aria-hidden /> : <Lock className="h-2.5 w-2.5" aria-hidden />}
                    </span>
                    <span>
                      <span className={cn('font-medium', earned && 'text-foreground')}>{a.title}</span>
                      <span className="sr-only">{earned ? ' (conquistada)' : ' (não conquistada)'}</span>
                      <span className="block text-muted-foreground">{a.description}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>

          <section className="rounded-xl border border-border/60 bg-card p-6 shadow-sm">
            <h3 className="font-display text-xl font-normal tracking-[-0.01em]">Os números da jornada</h3>
            <dl className="mt-3 divide-y divide-border/50 text-sm">
              <Row term="Patrimônio no início" value={journey.history[0]?.netWorth ?? 0} />
              <Row term="Salários recebidos" value={t.income} />
              <Row term="Custos fixos pagos" value={-t.fixed} />
              <Row term="Dinheiro extra" value={t.extra} />
              <Row term="Gastos das cartas" value={-t.spent} />
              <Row term="Rendimentos" value={Math.round((t.yields + t.market) * 100) / 100} />
              <Row term="Juros pagos" value={-t.interest} />
              {t.fees > 0 ? <Row term="Custo de resgates às pressas" value={-t.fees} /> : null}
              {t.lost > 0 ? <Row term="Perdido em golpe" value={-t.lost} /> : null}
              <Row term="Patrimônio final" value={nw} strong />
            </dl>
            {record.played > 1 && record.best ? (
              <p className="mt-4 text-xs text-muted-foreground">
                Melhor resultado: {brl(record.best.goal)} em {record.best.monthsUsed} de {record.best.deadline} meses ·{' '}
                {record.wins} de {record.played} jornadas concluídas.
              </p>
            ) : null}
          </section>
        </div>

        <p className="text-xs text-muted-foreground">
          Simulação educativa: personagem, preços, juros e rendimentos são fictícios e servem só para comparar escolhas.
        </p>
      </m.div>
    </LazyMotion>
  )
}

function ReportList({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <section className="rounded-xl border border-border/60 bg-card p-6 shadow-sm">
      <h3 className="font-display text-xl font-normal tracking-[-0.01em]">{title}</h3>
      {items.length ? (
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm marker:text-muted-foreground">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">{empty}</p>
      )}
    </section>
  )
}

function Row({ term, value, strong }: { term: string; value: number; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className={cn('text-muted-foreground', strong && 'font-medium text-foreground')}>{term}</dt>
      <dd className={cn('tabular-nums', strong && 'font-semibold')}>
        {value < 0 ? '−' : ''}
        {brl(Math.abs(value))}
      </dd>
    </div>
  )
}
