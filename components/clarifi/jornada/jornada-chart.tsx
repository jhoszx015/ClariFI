'use client'

import { useId, useMemo } from 'react'
import { Area, AreaChart, CartesianGrid, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartStage, useChartMotion } from '@/components/clarifi/chart-stage'
import { brl } from '@/lib/jornada/engine'
import type { JourneyState } from '@/lib/jornada/types'

/**
 * Patrimônio mês a mês rumo à linha do objetivo, no traço do registrador do painel.
 * Os meses que faltam ficam em branco até o prazo, para a distância ficar visível.
 */

function compact(v: number): string {
  const abs = Math.abs(v)
  const sign = v < 0 ? '−' : ''
  if (abs >= 1000) {
    const k = abs / 1000
    return `${sign}R$ ${(Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1)).replace('.', ',')}k`
  }
  return `${sign}R$ ${abs.toFixed(0)}`
}

function JourneyTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: { value?: number | null }[]
  label?: number
}) {
  const v = payload?.[0]?.value
  if (!active || v === null || v === undefined) return null
  return (
    <div className="rounded-md border border-border/70 bg-popover px-3 py-2 shadow-md">
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
        {label === 0 ? 'Início' : `Mês ${label}`}
      </p>
      <p className="mt-0.5 text-sm font-medium tabular-nums text-popover-foreground">{brl(v)}</p>
    </div>
  )
}

export function JornadaChart({ journey, height = 160 }: { journey: JourneyState; height?: number }) {
  const motion = useChartMotion()
  const fillId = useId().replace(/:/g, '')
  const data = useMemo(() => {
    const byMonth = new Map(journey.history.map((h) => [h.month, h.netWorth]))
    return Array.from({ length: journey.months + 1 }, (_, m) => ({ month: m, value: byMonth.get(m) ?? null }))
  }, [journey.history, journey.months])
  const lastMonth = journey.history[journey.history.length - 1]?.month ?? 0
  const values = journey.history.map((h) => h.netWorth)
  const min = Math.min(0, ...values)
  const max = Math.max(journey.goal, ...values)
  const pad = (max - min) * 0.08
  const step = journey.months <= 8 ? 2 : 3
  const ticks = Array.from({ length: journey.months + 1 }, (_, m) => m).filter(
    (m) => m === 0 || m === journey.months || (m % step === 0 && journey.months - m >= 2),
  )

  return (
    <div style={{ height }} className="w-full" role="img" aria-label={`Patrimônio de ${brl(values[values.length - 1] ?? 0)} no mês ${lastMonth}, objetivo de ${brl(journey.goal)} até o mês ${journey.months}.`}>
      <ChartStage>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ink)" stopOpacity={0.2} />
              <stop offset="100%" stopColor="var(--ink)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" strokeOpacity={0.6} strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="month"
            axisLine={false}
            tickLine={false}
            ticks={ticks}
            interval={0}
            tick={{ fontSize: 10, fontFamily: 'var(--font-mono)' }}
            tickFormatter={(m: number) => (m === 0 ? 'INÍCIO' : `M${m}`)}
            dy={4}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={66}
            ticks={[0, journey.goal / 2, journey.goal]}
            domain={[min - pad, max + pad]}
            tick={{ fontSize: 10 }}
            tickFormatter={(v) => compact(Number(v))}
          />
          <ReferenceLine y={0} stroke="var(--foreground)" strokeOpacity={0.25} />
          <ReferenceLine
            y={journey.goal}
            stroke="var(--ink)"
            strokeDasharray="4 4"
            strokeOpacity={0.7}
            label={{
              value: 'Objetivo',
              position: 'insideTopRight',
              fontSize: 10,
              fill: 'var(--ink)',
              fontFamily: 'var(--font-mono)',
            }}
          />
          <Tooltip
            content={<JourneyTooltip />}
            cursor={{ stroke: 'var(--foreground)', strokeOpacity: 0.25, strokeDasharray: '3 3' }}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="var(--ink)"
            strokeWidth={2}
            fill={`url(#${fillId})`}
            connectNulls={false}
            dot={(props: { cx?: number; cy?: number; index?: number; value?: number | null }) => {
              const { cx, cy, index, value } = props
              if (index !== lastMonth || cx === undefined || cy === undefined || value === null) {
                return <g key={`d-${index}`} />
              }
              return (
                <g key={`d-${index}`}>
                  <circle cx={cx} cy={cy} r={8} fill="var(--ink)" opacity={0.14} />
                  <circle cx={cx} cy={cy} r={3.5} fill="var(--ink)" stroke="var(--card)" strokeWidth={2} />
                </g>
              )
            }}
            activeDot={{ r: 4.5, fill: 'var(--ink)', stroke: 'var(--card)', strokeWidth: 2 }}
            {...motion(0, 700)}
          />
        </AreaChart>
      </ChartStage>
    </div>
  )
}
