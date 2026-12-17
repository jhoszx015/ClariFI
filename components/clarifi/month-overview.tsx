'use client'

import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { LazyMotion, domMax, m, useReducedMotion } from 'framer-motion'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { ChartStage, useChartMotion } from '@/components/clarifi/chart-stage'
import { monthDelta, type MonthMetric, type MonthPoint } from '@/lib/dashboard/month-series'
import type { ChartHeight } from '@/lib/dashboard/dashboard-layout'
import { playSound } from '@/lib/sound/ui-sounds'
import { cn } from '@/lib/utils'

/**
 * Visão do mês: os quatro números do mês viram abas. A aba escolhida inverte (fica escura)
 * e troca o gráfico de baixo pela série daquele número nos últimos seis meses.
 */

type Tab = {
  id: MonthMetric
  label: string
  chartTitle: string
  caption: string
  /** Para despesas, cair é bom. */
  lowerIsBetter?: boolean
}

const TABS: Tab[] = [
  {
    id: 'patrimony',
    label: 'Patrimônio',
    chartTitle: 'Patrimônio no fim de cada mês',
    caption: 'Pela mesma regra da tela Patrimônio. Bens sem histórico entram com o valor atual.',
  },
  {
    id: 'income',
    label: 'Receitas',
    chartTitle: 'Receitas por mês',
    caption: 'Soma das entradas lançadas em cada mês.',
  },
  {
    id: 'expenses',
    label: 'Despesas',
    chartTitle: 'Despesas por mês',
    caption: 'Soma das saídas lançadas em cada mês.',
    lowerIsBetter: true,
  },
  {
    id: 'savings',
    label: 'Economia',
    chartTitle: 'Economia por mês',
    caption: 'Receitas menos despesas. Barra apagada: mês em que saiu mais do que entrou.',
  },
]

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const brlCompact = (v: number) => {
  const abs = Math.abs(v)
  if (abs >= 1000) {
    const k = abs / 1000
    return `${v < 0 ? '−' : ''}R$ ${(Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1)).replace('.', ',')}k`
  }
  return `${v < 0 ? '−' : ''}R$ ${abs.toFixed(0)}`
}
const pct = (v: number) => `${Math.abs(v).toFixed(1).replace('.', ',')}%`

/** Altura do gráfico escolhida no editor do painel. */
const CHART_HEIGHT: Record<ChartHeight, string> = {
  compact: 'h-[170px] md:h-[190px]',
  regular: 'h-[230px] md:h-[260px]',
  tall: 'h-[320px] md:h-[380px]',
}

type Props = {
  points: MonthPoint[]
  /** Valores do mês atual como o resto do app mostra (resumo da store). */
  current: Record<MonthMetric, number>
  savingsRate: number
  chartHeight?: ChartHeight
}

export function MonthOverview({ points, current, savingsRate, chartHeight = 'regular' }: Props) {
  const [metric, setMetric] = useState<MonthMetric>('patrimony')
  const reduced = useReducedMotion()
  const baseId = useId()
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const prevLabel = points.length >= 2 ? points[points.length - 2].label : ''
  const tab = TABS.find((t) => t.id === metric)!
  // Sem nenhum valor no período, o gráfico só mostraria uma escala sem sentido.
  const empty = points.every((p) => !p[metric])

  const choose = (id: MonthMetric) => {
    if (id === metric) return
    setMetric(id)
    playSound('tick')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((t) => t.id === metric)
    const next =
      e.key === 'ArrowRight'
        ? (i + 1) % TABS.length
        : e.key === 'ArrowLeft'
          ? (i - 1 + TABS.length) % TABS.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? TABS.length - 1
              : -1
    if (next < 0) return
    e.preventDefault()
    choose(TABS[next].id)
    tabRefs.current[next]?.focus()
  }

  return (
    <LazyMotion features={domMax} strict>
      <section
        className="overflow-hidden rounded-xl border border-border/70 bg-card text-card-foreground shadow-sm"
        data-tour="dashboard-summary"
        aria-label="Visão do mês"
      >
        <div
          role="tablist"
          aria-label="Indicador do mês"
          className="grid grid-cols-2 border-b border-border/70 xl:grid-cols-4"
          onKeyDown={onKeyDown}
        >
          {TABS.map((t, i) => {
            const selected = t.id === metric
            const delta = monthDelta(points, t.id)
            const good = delta === null ? null : t.lowerIsBetter ? delta < 0 : delta > 0
            const value = current[t.id]
            return (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[i] = el
                }}
                id={`${baseId}-tab-${t.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls={`${baseId}-panel`}
                tabIndex={selected ? 0 : -1}
                onClick={() => choose(t.id)}
                className={cn(
                  'group relative min-w-0 px-3 py-3.5 text-left outline-none transition-colors sm:px-4 sm:py-4 md:px-5 md:py-5',
                  'border-border/60 [&:nth-child(odd)]:border-r xl:border-r xl:last:border-r-0',
                  'max-xl:[&:nth-child(-n+2)]:border-b',
                  'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                  !selected && 'hover:bg-muted/40',
                )}
              >
                {selected ? (
                  <m.span
                    layoutId={`${baseId}-pill`}
                    className="absolute inset-0 bg-foreground"
                    transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 38 }}
                    aria-hidden
                  />
                ) : null}
                <span className={cn('relative z-10 flex flex-col gap-2', selected ? 'text-background' : 'text-foreground')}>
                  <span
                    className={cn(
                      'flex items-center justify-between font-mono text-[10.5px] uppercase tracking-[0.14em]',
                      selected ? 'text-background/70' : 'text-muted-foreground',
                    )}
                  >
                    {t.label}
                    <span
                      className={cn(
                        'h-1.5 w-1.5 rounded-full transition-opacity',
                        selected ? 'bg-background opacity-100' : 'bg-foreground/40 opacity-0 group-hover:opacity-100',
                      )}
                      aria-hidden
                    />
                  </span>
                  <span className="truncate font-display text-[1.15rem] leading-none tracking-[-0.02em] tabular-nums min-[420px]:text-[1.4rem] md:text-[1.8rem]">
                    {brl.format(value)}
                  </span>
                  <span
                    className={cn(
                      'flex items-center gap-1 text-xs',
                      selected
                        ? 'text-background/75'
                        : good === null
                          ? 'text-muted-foreground'
                          : good
                            ? 'text-success'
                            : 'text-muted-foreground',
                    )}
                  >
                    {t.id === 'savings' ? (
                      <>{savingsRate.toFixed(1).replace('.', ',')}% da renda</>
                    ) : delta === null ? (
                      <>
                        <Minus className="h-3 w-3" aria-hidden />
                        Sem base em {prevLabel}
                      </>
                    ) : (
                      <>
                        {delta >= 0 ? (
                          <ArrowUpRight className="h-3 w-3" aria-hidden />
                        ) : (
                          <ArrowDownRight className="h-3 w-3" aria-hidden />
                        )}
                        {pct(delta)} {delta >= 0 ? 'acima de' : 'abaixo de'} {prevLabel}
                      </>
                    )}
                  </span>
                </span>
              </button>
            )
          })}
        </div>

        <div
          role="tabpanel"
          id={`${baseId}-panel`}
          aria-labelledby={`${baseId}-tab-${metric}`}
          className="px-4 pb-4 pt-5 md:px-6 md:pb-5"
        >
          <m.div
            key={metric}
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between"
          >
            <h2 className="font-display text-xl tracking-[-0.01em] text-foreground">{tab.chartTitle}</h2>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
              Últimos {points.length} meses
            </p>
          </m.div>

          <div
            className={cn(
              'relative mt-3 w-full transition-[height] duration-300 ease-out motion-reduce:transition-none [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground',
              CHART_HEIGHT[chartHeight],
            )}
          >
            {empty ? (
              <div className="chart-ground flex h-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border/80 text-center">
                <p className="max-w-[36ch] text-sm text-muted-foreground">
                  Ainda não há lançamentos nos últimos {points.length} meses para desenhar esta linha.
                </p>
                <Link
                  href="/dashboard/transacoes"
                  className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink underline-offset-4 hover:underline"
                >
                  Registrar uma transação
                </Link>
              </div>
            ) : (
              <MonthChart key={metric} metric={metric} points={points} />
            )}
          </div>

          <p className="mt-2 border-t border-dashed border-border/70 pt-3 text-xs text-muted-foreground">
            {tab.caption}
          </p>
        </div>
      </section>
    </LazyMotion>
  )
}

function MonthTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: { value?: number | null }[]
  label?: string
}) {
  const v = payload?.[0]?.value
  if (!active || v === null || v === undefined) return null
  return (
    <div className="rounded-md border border-border/70 bg-popover px-3 py-2 shadow-md">
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-medium tabular-nums text-popover-foreground">{brl.format(v)}</p>
    </div>
  )
}

function MonthChart({ metric, points }: { metric: MonthMetric; points: MonthPoint[] }) {
  const motion = useChartMotion()
  const fillId = useId().replace(/:/g, '')
  const data = useMemo(() => points.map((p) => ({ label: p.label, value: p[metric] })), [points, metric])
  const lastIndex = data.length - 1

  const axisX = (
    <XAxis
      dataKey="label"
      axisLine={false}
      tickLine={false}
      tick={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', letterSpacing: '0.12em' }}
      tickFormatter={(v: string) => v.toUpperCase()}
      dy={6}
    />
  )
  const axisY = (
    <YAxis
      axisLine={false}
      tickLine={false}
      width={64}
      tick={{ fontSize: 10.5 }}
      tickFormatter={(v) => brlCompact(Number(v))}
    />
  )
  const grid = <CartesianGrid stroke="var(--border)" strokeOpacity={0.6} strokeDasharray="2 4" vertical={false} />

  if (metric === 'savings') {
    return (
      <ChartStage>
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 4 }} barCategoryGap="28%" maxBarSize={56}>
          {grid}
          {axisX}
          {axisY}
          <ReferenceLine y={0} stroke="var(--foreground)" strokeOpacity={0.35} />
          <Tooltip content={<MonthTooltip />} cursor={{ fill: 'var(--muted)', opacity: 0.5 }} />
          <Bar dataKey="value" radius={[3, 3, 3, 3]} {...motion(0, 900)}>
            {data.map((d, i) => (
              <Cell
                key={d.label}
                fill={(d.value ?? 0) >= 0 ? 'var(--ink)' : 'color-mix(in oklch, var(--foreground) 28%, transparent)'}
                fillOpacity={i === lastIndex ? 1 : 0.72}
              />
            ))}
          </Bar>
        </BarChart>
      </ChartStage>
    )
  }

  return (
    <ChartStage>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 4 }}>
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--ink)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--ink)" stopOpacity={0} />
          </linearGradient>
        </defs>
        {grid}
        {axisX}
        {axisY}
        <Tooltip content={<MonthTooltip />} cursor={{ stroke: 'var(--foreground)', strokeOpacity: 0.25, strokeDasharray: '3 3' }} />
        <Area
          type="monotone"
          dataKey="value"
          stroke="var(--ink)"
          strokeWidth={2}
          fill={`url(#${fillId})`}
          connectNulls={false}
          dot={(props: { cx?: number; cy?: number; index?: number; value?: number | null }) => {
            const { cx, cy, index, value } = props
            if (index !== lastIndex || cx === undefined || cy === undefined || value === null) {
              return <g key={`d-${index}`} />
            }
            return (
              <g key={`d-${index}`}>
                <circle cx={cx} cy={cy} r={9} fill="var(--ink)" opacity={0.14} />
                <circle cx={cx} cy={cy} r={4} fill="var(--ink)" stroke="var(--card)" strokeWidth={2} />
              </g>
            )
          }}
          activeDot={{ r: 5, fill: 'var(--ink)', stroke: 'var(--card)', strokeWidth: 2 }}
          {...motion(0, 1100)}
        />
      </AreaChart>
    </ChartStage>
  )
}
