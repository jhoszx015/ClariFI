'use client'

import { useEffect, useRef, useState } from 'react'
import { LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  CalendarClock,
  ChartLine,
  Check,
  ShoppingBag,
  TrendingUp,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Slider } from '@/components/ui/slider'
import { JornadaChart } from '@/components/clarifi/jornada/jornada-chart'
import { CARD_KIND_LABEL, RATES } from '@/lib/jornada/cards'
import {
  ACHIEVEMENTS,
  RED_STREAK_LIMIT,
  availableToAllocate,
  brl,
  currentCard,
  goalProgress,
  installmentsOwed,
  monthlySurplus,
  netWorth,
} from '@/lib/jornada/engine'
import type { Allocation, CardKind, JourneyState, MonthLine } from '@/lib/jornada/types'
import { cn } from '@/lib/utils'

const KIND_ICON: Record<CardKind, LucideIcon> = {
  tentacao: ShoppingBag,
  imprevisto: TriangleAlert,
  oportunidade: TrendingUp,
  compromisso: CalendarClock,
  mercado: ChartLine,
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const
const pct = (v: number) => `${(v * 100).toFixed(1).replace('.', ',').replace(',0', '')}%`

type PlayProps = {
  journey: JourneyState
  onChoose: (optionId: string) => void
  onContinue: () => void
  onAllocate: (alloc: Allocation) => void
  onNextMonth: () => void
}

/** Partida em andamento: o passo do mês à esquerda e a situação à direita. */
export function JornadaPlay({ journey, onChoose, onContinue, onAllocate, onNextMonth }: PlayProps) {
  return (
    <LazyMotion features={domAnimation} strict>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-4">
          <MobileStrip journey={journey} />
          {journey.phase === 'card' || journey.phase === 'card-result' ? (
            <CardStep journey={journey} onChoose={onChoose} onContinue={onContinue} />
          ) : journey.phase === 'allocate' ? (
            <AllocateStep key={journey.month} journey={journey} onAllocate={onAllocate} />
          ) : (
            <SummaryStep journey={journey} onNext={onNextMonth} />
          )}
        </div>
        <StatusPanel journey={journey} />
      </div>
    </LazyMotion>
  )
}

// —— Linhas de dinheiro

function Amount({ line, className }: { line: MonthLine; className?: string }) {
  const sign = line.amount > 0 ? '+' : line.amount < 0 ? '−' : ''
  return (
    <span
      className={cn(
        'shrink-0 tabular-nums',
        line.transfer ? 'text-muted-foreground' : line.amount > 0 ? 'text-primary' : 'text-foreground',
        className,
      )}
    >
      {sign}
      {brl(Math.abs(line.amount))}
      {line.perMonth ? <span className="text-muted-foreground"> /mês</span> : null}
    </span>
  )
}

function Lines({ lines }: { lines: MonthLine[] }) {
  return (
    <ul className="divide-y divide-border/50 text-sm">
      {lines.map((line, i) => (
        <li key={`${line.label}-${i}`} className="flex items-baseline justify-between gap-4 py-1.5">
          <span className={cn(line.transfer && 'text-muted-foreground')}>{line.label}</span>
          <Amount line={line} />
        </li>
      ))}
    </ul>
  )
}

// —— Faixa compacta no celular

function MobileStrip({ journey }: { journey: JourneyState }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card px-4 py-3 shadow-sm lg:hidden">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">
          Mês {journey.month} de {journey.months}
        </span>
        <span className="tabular-nums text-muted-foreground">
          Na conta <span className="text-foreground">{brl(journey.cash)}</span>
        </span>
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted-foreground">Patrimônio</span>
        <span className="tabular-nums">
          <span className="font-medium">{brl(netWorth(journey))}</span>
          <span className="text-muted-foreground"> de {brl(journey.goal)}</span>
        </span>
      </div>
      <Progress value={goalProgress(journey) * 100} className="mt-2 h-1" aria-label="Progresso até o objetivo" />
    </div>
  )
}

// —— Cartas

function CardStep({
  journey,
  onChoose,
  onContinue,
}: {
  journey: JourneyState
  onChoose: (optionId: string) => void
  onContinue: () => void
}) {
  const reduce = useReducedMotion()
  const card = currentCard(journey)
  const continueRef = useRef<HTMLButtonElement>(null)
  const cardRef = useRef<HTMLElement>(null)
  const chosen = journey.phase === 'card-result' ? journey.lastChoice : null

  useEffect(() => {
    if (chosen) continueRef.current?.focus({ preventScroll: true })
  }, [chosen])

  // Carta nova: se o foco ficou solto (o botão anterior sumiu), ele vai para a carta,
  // e o Tab segue para as escolhas. Não tira o foco de quem está em outro lugar.
  useEffect(() => {
    if (journey.phase !== 'card') return
    if (!document.activeElement || document.activeElement === document.body) {
      cardRef.current?.focus({ preventScroll: true })
    }
  }, [journey.month, journey.handIndex, journey.phase])

  if (!card) return null
  const option = chosen ? card.options.find((o) => o.id === chosen.optionId) : undefined
  const isLast = journey.handIndex >= journey.hand.length - 1
  const Icon = KIND_ICON[card.kind]

  return (
    <div className="space-y-4">
      <section aria-label="Abertura do mês" className="rounded-xl border border-dashed border-border px-4 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
          <span className="font-medium">Abertura do mês {journey.month}</span>
          <span className="text-muted-foreground">
            Carta {journey.handIndex + 1} de {journey.hand.length}
          </span>
        </div>
        <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          {journey.openingLines.map((line) => (
            <li key={line.label}>
              {line.label} <Amount line={line} />
            </li>
          ))}
        </ul>
      </section>

      <div style={{ perspective: 1100 }}>
        <m.article
          ref={cardRef}
          tabIndex={-1}
          key={`${journey.month}-${journey.handIndex}`}
          initial={reduce ? false : { opacity: 0, rotateY: -55, x: 24 }}
          animate={{ opacity: 1, rotateY: 0, x: 0 }}
          transition={{ duration: 0.55, ease: EASE_OUT }}
          style={{ transformOrigin: 'left center' }}
          className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm outline-none"
          aria-labelledby="jornada-card-title"
        >
          <div className="flex items-start justify-between gap-4 px-6 pt-6">
            <h2 id="jornada-card-title" className="font-display text-2xl font-normal tracking-[-0.01em] text-balance">
              {card.title}
            </h2>
            <span className="mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/70 px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {CARD_KIND_LABEL[card.kind]}
            </span>
          </div>
          <p className="px-6 pt-2 text-[15px] text-muted-foreground">{card.text}</p>

          <div className="grid gap-2 p-6" role="group" aria-label="Escolhas">
            {card.options.map((o) => {
              const picked = option?.id === o.id
              return (
                <button
                  key={o.id}
                  type="button"
                  disabled={Boolean(chosen)}
                  aria-pressed={picked}
                  onClick={() => onChoose(o.id)}
                  className={cn(
                    'group flex w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm font-medium',
                    'transition-[background-color,border-color,opacity,transform] duration-150 ease-out',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                    !chosen && 'border-border hover:border-foreground/30 hover:bg-muted/50 active:scale-[0.99]',
                    chosen && !picked && 'border-border/60 opacity-45',
                    picked && 'border-primary bg-primary/[0.06]',
                  )}
                >
                  <span>{o.label}</span>
                  {picked ? (
                    <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                  ) : (
                    <ArrowRight
                      className={cn(
                        'h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-opacity',
                        !chosen && 'group-hover:opacity-100 group-focus-visible:opacity-100',
                      )}
                      aria-hidden
                    />
                  )}
                </button>
              )
            })}
          </div>

          {chosen && option ? (
            <m.div
              initial={reduce ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
              className="border-t border-border/60 bg-muted/35 px-6 py-5"
              aria-live="polite"
            >
              {chosen.lines.length > 0 ? (
                <Lines lines={chosen.lines} />
              ) : (
                <p className="text-sm text-muted-foreground">Nada mudou no dinheiro agora.</p>
              )}
              <p className="mt-3 text-sm leading-relaxed">
                <span className="font-medium">Por que importa: </span>
                {option.lesson}
              </p>
              <div className="mt-4 flex justify-end">
                <Button ref={continueRef} onClick={onContinue} className="gap-2">
                  {isLast ? 'Dividir a sobra' : 'Próxima carta'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </m.div>
          ) : null}
        </m.article>
      </div>
    </div>
  )
}

// —— Divisão da sobra

type Destination = keyof Allocation

const DESTINATIONS: { key: Destination; title: string; hint: string; swatch: string }[] = [
  {
    key: 'debt',
    title: 'Pagar o cartão',
    hint: `A dívida no rotativo cresce ${pct(RATES.card)} ao mês.`,
    swatch: 'bg-foreground/80',
  },
  {
    key: 'reserve',
    title: 'Reserva',
    hint: `Rende ${pct(RATES.reserve)} ao mês e cobre imprevistos sem juros.`,
    swatch: 'bg-primary',
  },
  {
    key: 'invest',
    title: 'Investimentos',
    hint: `Rende mais na média, mas oscila. Resgatar às pressas custa ${pct(RATES.earlyRedeemFee)}.`,
    swatch: 'bg-primary/45',
  },
]

function AllocateStep({ journey, onAllocate }: { journey: JourneyState; onAllocate: (a: Allocation) => void }) {
  const reduce = useReducedMotion()
  const available = availableToAllocate(journey)
  const [alloc, setAlloc] = useState<Allocation>({ debt: 0, reserve: 0, invest: 0 })
  const used = alloc.debt + alloc.reserve + alloc.invest
  const remaining = Math.max(0, Math.round((available - used) * 100) / 100)
  const rows = DESTINATIONS.filter((d) => d.key !== 'debt' || journey.cardDebt > 0)
  const capOf = (key: Destination) => (key === 'debt' ? Math.min(journey.cardDebt, available) : available)

  function set(key: Destination, value: number) {
    setAlloc((prev) => {
      const others = prev.debt + prev.reserve + prev.invest - prev[key]
      const room = Math.max(0, available - others)
      return { ...prev, [key]: Math.round(Math.min(value, room, capOf(key)) * 100) / 100 }
    })
  }

  return (
    <m.section
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE_OUT }}
      className="rounded-xl border border-border/70 bg-card p-6 shadow-sm"
      aria-labelledby="jornada-allocate-title"
    >
      <h2 id="jornada-allocate-title" className="font-display text-2xl font-normal tracking-[-0.01em]">
        Para onde vai a sobra?
      </h2>

      {available <= 0 ? (
        <>
          <p className="mt-2 max-w-prose text-[15px] text-muted-foreground">
            Não sobrou dinheiro este mês.{' '}
            {journey.cash < 0
              ? `Faltam ${brl(-journey.cash)}: a reserva cobre primeiro, depois um resgate dos investimentos; o resto vira cheque especial, com juros de ${pct(RATES.overdraft)} ao mês.`
              : 'A conta fechou no zero.'}
          </p>
          <div className="mt-6 flex justify-end">
            <Button onClick={() => onAllocate({ debt: 0, reserve: 0, invest: 0 })} className="gap-2">
              Fechar o mês
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-1 text-[15px] text-muted-foreground">
            Na conta: <span className="font-medium tabular-nums text-foreground">{brl(available)}</span>. O que ficar
            nela não rende nada.
          </p>

          <div
            className="mt-5 flex h-2.5 overflow-hidden rounded-full bg-muted"
            role="img"
            aria-label={`Divisão: ${rows.map((r) => `${r.title} ${brl(alloc[r.key])}`).join(', ')}, fica na conta ${brl(remaining)}.`}
          >
            {rows.map((r) => (
              <div
                key={r.key}
                className={cn(r.swatch, 'h-full transition-[width] duration-200 ease-out')}
                style={{ width: `${(alloc[r.key] / available) * 100}%` }}
              />
            ))}
          </div>

          <div className="mt-6 space-y-6">
            {rows.map((r) => {
              const cap = capOf(r.key)
              const value = alloc[r.key]
              const canAdd = remaining > 0 && value < cap
              return (
                <div key={r.key}>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <span className={cn('h-2.5 w-2.5 rounded-full', r.swatch)} aria-hidden />
                      {r.title}
                    </span>
                    <span className="text-sm font-medium tabular-nums">{brl(value)}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {r.key === 'debt' ? `Dívida de ${brl(journey.cardDebt)}. ` : ''}
                    {r.hint}
                  </p>
                  <div className="mt-3 flex items-center gap-3">
                    <Slider
                      value={[value]}
                      min={0}
                      max={Math.max(cap, 1)}
                      step={10}
                      disabled={cap <= 0}
                      onValueChange={([v]) => set(r.key, v)}
                      aria-label={r.title}
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!canAdd}
                      onClick={() => set(r.key, value + remaining)}
                      className="h-7 shrink-0 px-2.5 text-xs"
                    >
                      {r.key === 'debt' && journey.cardDebt <= value + remaining ? 'Quitar' : 'Pôr o resto'}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-5">
            <p className="text-sm text-muted-foreground">
              Fica na conta: <span className="tabular-nums text-foreground">{brl(remaining)}</span>
            </p>
            <Button onClick={() => onAllocate(alloc)} className="gap-2">
              Fechar o mês
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </>
      )}
    </m.section>
  )
}

// —— Fechamento do mês

function SummaryStep({ journey, onNext }: { journey: JourneyState; onNext: () => void }) {
  const reduce = useReducedMotion()
  const nextRef = useRef<HTMLButtonElement>(null)
  const nw = netWorth(journey)
  const prev = journey.history[journey.history.length - 2]?.netWorth ?? nw
  const delta = Math.round(nw - prev)
  const all = [...journey.openingLines, ...journey.monthLines]
  const flows = all.filter((l) => !l.transfer && !l.perMonth)
  const moves = all.filter((l) => l.transfer)
  const recurring = all.filter((l) => l.perMonth)

  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true })
  }, [journey.month])

  const verdict =
    journey.outcome === 'goal'
      ? 'Você chegou ao objetivo.'
      : journey.outcome === 'sufoco'
        ? `${RED_STREAK_LIMIT} meses seguidos no cheque especial: a jornada acabou.`
        : journey.outcome === 'deadline'
          ? 'O prazo acabou.'
          : null

  return (
    <m.section
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE_OUT }}
      className="rounded-xl border border-border/70 bg-card p-6 shadow-sm"
      aria-labelledby="jornada-summary-title"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 id="jornada-summary-title" className="font-display text-2xl font-normal tracking-[-0.01em]">
          Fim do mês {journey.month}
        </h2>
        <p className="text-sm tabular-nums" aria-live="polite">
          <span className="text-muted-foreground">Patrimônio </span>
          <span className="font-medium">{brl(nw)}</span>{' '}
          <span className={cn(delta >= 0 ? 'text-primary' : 'text-signal')}>
            ({delta >= 0 ? '+' : '−'}
            {brl(Math.abs(delta))} no mês)
          </span>
        </p>
      </div>

      {journey.cash < 0 && !journey.outcome ? (
        <p className="mt-4 rounded-lg border border-signal/40 bg-signal/[0.06] px-4 py-3 text-sm">
          A conta terminou no vermelho ({journey.redStreak} de {RED_STREAK_LIMIT} meses seguidos). No terceiro, a
          jornada acaba.
        </p>
      ) : null}
      {verdict ? <p className="mt-4 text-[15px] font-medium">{verdict}</p> : null}

      <div className="mt-5 grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="mb-1 text-sm font-semibold">Entradas e saídas</h3>
          <Lines lines={flows} />
        </div>
        <div className="space-y-5">
          {moves.length ? (
            <div>
              <h3 className="mb-1 text-sm font-semibold">Dinheiro que mudou de lugar</h3>
              <Lines lines={moves} />
            </div>
          ) : null}
          {recurring.length ? (
            <div>
              <h3 className="mb-1 text-sm font-semibold">Muda nos próximos meses</h3>
              <Lines lines={recurring} />
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-6 flex justify-end">
        <Button ref={nextRef} onClick={onNext} className="gap-2">
          {journey.outcome ? 'Ver resultado' : `Começar o mês ${journey.month + 1}`}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </m.section>
  )
}

// —— Situação

function StatusPanel({ journey }: { journey: JourneyState }) {
  const nw = netWorth(journey)
  const owed = installmentsOwed(journey)
  const earned = ACHIEVEMENTS.filter((a) => journey.achievements.includes(a.id))

  return (
    <aside
      aria-label="Situação da jornada"
      className="space-y-5 rounded-xl border border-border/60 bg-card p-5 shadow-sm lg:sticky lg:top-4"
    >
      <div>
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-medium">
            Mês {journey.month} de {journey.months}
          </span>
          <span className="text-muted-foreground">
            {journey.months - journey.month === 0
              ? 'último mês'
              : `${journey.months - journey.month} ${journey.months - journey.month === 1 ? 'restante' : 'restantes'}`}
          </span>
        </div>
        <ol className="mt-2 flex gap-1" aria-hidden>
          {Array.from({ length: journey.months }, (_, i) => i + 1).map((m) => (
            <li
              key={m}
              className={cn(
                'h-1.5 flex-1 rounded-full',
                m < journey.month || (m === journey.month && journey.phase === 'summary')
                  ? 'bg-primary'
                  : m === journey.month
                    ? 'bg-primary/40'
                    : 'bg-muted',
              )}
            />
          ))}
        </ol>
      </div>

      <div>
        <p className="text-sm text-muted-foreground">Patrimônio</p>
        <p className="font-display text-[2rem] leading-tight tabular-nums">{brl(nw)}</p>
        <p className="text-sm text-muted-foreground">
          de {brl(journey.goal)}
          {journey.goalLabel ? ` · ${journey.goalLabel}` : ''}
        </p>
        <Progress value={goalProgress(journey) * 100} className="mt-3 h-1.5" aria-label="Progresso até o objetivo" />
      </div>

      <JornadaChart journey={journey} height={150} />

      <dl className="divide-y divide-border/50 text-sm">
        <Balance term={journey.cash < 0 ? 'Cheque especial' : 'Na conta'} value={journey.cash} alert={journey.cash < 0} />
        <Balance term="Reserva" value={journey.reserve} />
        <Balance term="Investimentos" value={journey.invested} />
        {journey.scam > 0 ? <Balance term='Aplicação "garantida"' value={journey.scam} /> : null}
        {journey.cardDebt > 0 ? <Balance term="Cartão no rotativo" value={-journey.cardDebt} alert /> : null}
        {owed > 0 ? <Balance term="Parcelas a pagar" value={-owed} /> : null}
        <Balance term="Sobra prevista por mês" value={monthlySurplus(journey)} strong />
      </dl>

      {earned.length ? (
        <div>
          <h3 className="text-sm font-semibold">Conquistas</h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {earned.map((a) => (
              <li
                key={a.id}
                title={a.description}
                className="rounded-full border border-primary/30 bg-primary/[0.06] px-2.5 py-1 text-xs text-foreground"
              >
                {a.title}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">Simulação com valores fictícios. Nada aqui entra nos seus registros.</p>
    </aside>
  )
}

function Balance({ term, value, alert, strong }: { term: string; value: number; alert?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className={cn('text-muted-foreground', strong && 'text-foreground')}>{term}</dt>
      <dd className={cn('tabular-nums', alert && 'text-signal', strong && 'font-medium')}>
        {value < 0 ? '−' : ''}
        {brl(Math.abs(value))}
      </dd>
    </div>
  )
}
