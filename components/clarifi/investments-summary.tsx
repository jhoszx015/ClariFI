'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { useFinanceStore } from '@/lib/store/finance-store'
import { computeNetWorth } from '@/lib/store/net-worth'
import { investmentAllocation, monthlyInvestmentContributions } from '@/lib/analytics/investments'
import { cn } from '@/lib/utils'

const brl = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)

const pct = (share: number) =>
  `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: share < 0.1 ? 1 : 0 }).format(share * 100)}%`

const LABEL = 'font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground'

/**
 * "Onde está investido": total e divisão entre as aplicações cadastradas.
 * Usado em Patrimônio e como bloco opcional do painel.
 */
export function InvestmentAllocationCard({
  className,
  emptyHint = 'Use “Adicionar conta” e escolha o grupo Investimentos para ver aqui como o dinheiro está distribuído.',
  footer,
}: {
  className?: string
  emptyHint?: string
  footer?: React.ReactNode
}) {
  const accountBuckets = useFinanceStore((s) => s.accountBuckets)
  const transactions = useFinanceStore((s) => s.transactions)

  const total = useMemo(
    () => computeNetWorth({ accountBuckets, transactions }).bucketTotals.investments,
    [accountBuckets, transactions],
  )
  const slices = useMemo(() => investmentAllocation(accountBuckets.investments), [accountBuckets.investments])

  return (
    <Card className={cn('border-border/60 shadow-sm', className)}>
      <CardContent className="p-5">
        <p className={LABEL}>Onde está investido</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{brl(total)}</p>
        {slices.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Nenhuma aplicação cadastrada. {emptyHint}</p>
        ) : (
          <ul className="mt-5 space-y-3.5">
            {slices.map((slice) => (
              <li key={slice.id}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">{slice.name}</span>
                  <span className="shrink-0 tabular-nums">
                    {brl(slice.value)}
                    <span className="ml-2 inline-block w-11 text-right text-xs text-muted-foreground">
                      {pct(slice.share)}
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div className="h-full rounded-full bg-ink" style={{ width: `${slice.share * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {footer}
      </CardContent>
    </Card>
  )
}

/**
 * Investimentos dentro de Patrimônio. Mostra só dados reais: as aplicações cadastradas
 * e os aportes registrados. Não há histórico de rentabilidade, então não há gráfico de evolução.
 */
export function InvestmentsSummary() {
  const transactions = useFinanceStore((s) => s.transactions)
  const contributions = useMemo(() => monthlyInvestmentContributions(transactions), [transactions])

  const contributed = contributions.reduce((sum, m) => sum + m.amount, 0)
  const thisMonth = contributions[contributions.length - 1]?.amount ?? 0
  const peak = Math.max(...contributions.map((m) => m.amount), 0)

  return (
    <section id="investimentos" aria-labelledby="investimentos-title" className="scroll-mt-24 space-y-4">
      <div>
        <h2 id="investimentos-title" className="font-display text-2xl font-normal tracking-[-0.01em]">
          Investimentos
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Calculado a partir das aplicações cadastradas acima e dos aportes registrados em Transações.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <InvestmentAllocationCard className="lg:col-span-3" />

        <Card className="border-border/60 shadow-sm lg:col-span-2">
          <CardContent className="p-5">
            <p className={LABEL}>Aportes · últimos 6 meses</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{brl(contributed)}</p>
            <p className="mt-1 text-sm text-muted-foreground">Este mês: {brl(thisMonth)}</p>
            {contributed === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Nenhum aporte registrado. Para acompanhar, registre cada aporte como despesa na categoria
                Investimentos em{' '}
                <Link href="/dashboard/transacoes?add=1" className="text-ink underline-offset-4 hover:underline">
                  Transações
                </Link>
                .
              </p>
            ) : (
              <ol className="mt-5 grid h-28 grid-cols-6 items-end gap-2" aria-label="Aportes por mês">
                {contributions.map((m, i) => {
                  const height = peak > 0 ? Math.max((m.amount / peak) * 100, m.amount > 0 ? 6 : 0) : 0
                  const current = i === contributions.length - 1
                  return (
                    <li key={m.key} className="flex h-full flex-col items-center justify-end gap-1.5">
                      <span className="sr-only">
                        {m.label}: {brl(m.amount)}
                      </span>
                      <div
                        className={cn(
                          'w-full max-w-9 rounded-t-[3px]',
                          m.amount > 0 ? (current ? 'bg-ink' : 'bg-ink/35') : 'h-px bg-border',
                        )}
                        style={m.amount > 0 ? { height: `${height}%` } : undefined}
                        title={brl(m.amount)}
                        aria-hidden
                      />
                      <span
                        aria-hidden
                        className={cn(
                          'font-mono text-[10px] uppercase tracking-[0.1em]',
                          current ? 'text-foreground' : 'text-muted-foreground',
                        )}
                      >
                        {m.label}
                      </span>
                    </li>
                  )
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
