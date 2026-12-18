'use client'

import { useId, useState, type FormEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { CHARACTER, RATES } from '@/lib/jornada/cards'
import { GOAL_MAX, GOAL_MIN, GOAL_STEP, brl, clampGoal, monthsForGoal } from '@/lib/jornada/engine'
import type { UserJourneys } from '@/lib/store/jornada-store'
import { cn } from '@/lib/utils'

const PRESETS = [3000, 5000, 10000, 15000]
const FIXED_TOTAL = CHARACTER.fixedCosts.reduce((sum, c) => sum + c.amount, 0)

/** Tela inicial: o objetivo e a situação de partida. */
export function JornadaStart({
  record,
  onStart,
}: {
  record: UserJourneys
  onStart: (goal: number, goalLabel: string) => void
}) {
  const [raw, setRaw] = useState('10000')
  const [label, setLabel] = useState('')
  const goalId = useId()
  const labelId = useId()
  const hintId = useId()
  const typed = Number(raw.replace(/\D/g, ''))
  const valid = Number.isFinite(typed) && typed >= GOAL_MIN && typed <= GOAL_MAX
  const goal = clampGoal(valid ? typed : 10000)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    onStart(goal, label)
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <Card className="border-border/60 shadow-sm">
        <CardContent className="p-6 md:p-8">
          <form onSubmit={submit} className="space-y-7">
            <div className="space-y-3">
              <Label htmlFor={goalId} className="font-display text-2xl font-normal tracking-[-0.01em]">
                Quanto você quer juntar?
              </Label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Valores sugeridos">
                {PRESETS.map((v) => (
                  <Button
                    key={v}
                    type="button"
                    size="sm"
                    variant={valid && goal === v ? 'default' : 'outline'}
                    aria-pressed={valid && goal === v}
                    className="tabular-nums"
                    onClick={() => setRaw(String(v))}
                  >
                    {brl(v)}
                  </Button>
                ))}
              </div>
              <div className="relative max-w-56">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
                  R$
                </span>
                <Input
                  id={goalId}
                  inputMode="numeric"
                  autoComplete="off"
                  value={raw}
                  onChange={(e) => setRaw(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
                  aria-describedby={hintId}
                  aria-invalid={!valid}
                  className="pl-9 text-base tabular-nums"
                />
              </div>
              <p id={hintId} className={cn('text-sm', valid ? 'text-muted-foreground' : 'text-destructive')}>
                {valid
                  ? `${typed !== goal ? `Vamos usar ${brl(goal)} (múltiplos de ${brl(GOAL_STEP)}). ` : ''}Prazo: ${monthsForGoal(goal)} meses. O prazo cresce com o objetivo.`
                  : `Escolha um valor entre ${brl(GOAL_MIN)} e ${brl(GOAL_MAX)}, em passos de ${brl(GOAL_STEP)}.`}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor={labelId}>Para quê? (opcional)</Label>
              <Input
                id={labelId}
                value={label}
                maxLength={60}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Ex.: reserva de emergência, viagem, entrada de um carro"
              />
            </div>

            <Button type="submit" size="lg" disabled={!valid} className="gap-2">
              Começar jornada
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-6">
        <section className="rounded-xl border border-border/60 bg-card p-6 shadow-sm">
          <h2 className="font-display text-xl font-normal tracking-[-0.01em]">Sua situação inicial</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {CHARACTER.title}. {CHARACTER.summary}
          </p>
          <dl className="mt-4 divide-y divide-border/60 text-sm">
            <Row term="Salário líquido" value={brl(CHARACTER.income)} />
            <Row term="Custos fixos" value={`−${brl(FIXED_TOTAL)}`} />
            <Row term="Sobra prevista por mês" value={brl(CHARACTER.income - FIXED_TOTAL)} strong />
            <Row term="Na conta" value={brl(CHARACTER.cash)} />
            <Row
              term={`Fatura no rotativo (${Math.round(RATES.card * 100)}% ao mês)`}
              value={`−${brl(CHARACTER.cardDebt)}`}
            />
          </dl>
        </section>

        <section className="px-1">
          <h2 className="text-sm font-semibold">Como funciona</h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground marker:text-foreground/60">
            <li>Cada rodada é um mês: o salário entra e as contas saem.</li>
            <li>Duas cartas pedem uma decisão: tentações, imprevistos, oportunidades.</li>
            <li>Você divide a sobra entre reserva, investimentos e o cartão.</li>
            <li>Chegue ao objetivo antes do prazo. Três meses seguidos no cheque especial encerram a jornada.</li>
          </ol>
          {record.played > 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              {record.best
                ? `Seu melhor resultado: ${brl(record.best.goal)} em ${record.best.monthsUsed} de ${record.best.deadline} meses. `
                : ''}
              {record.played} {record.played === 1 ? 'jornada jogada' : 'jornadas jogadas'}, {record.wins}{' '}
              {record.wins === 1 ? 'concluída' : 'concluídas'}.
            </p>
          ) : null}
        </section>
      </div>
    </div>
  )
}

function Row({ term, value, strong }: { term: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className={cn('text-muted-foreground', strong && 'font-medium text-foreground')}>{term}</dt>
      <dd className={cn('tabular-nums', strong && 'font-semibold')}>{value}</dd>
    </div>
  )
}
