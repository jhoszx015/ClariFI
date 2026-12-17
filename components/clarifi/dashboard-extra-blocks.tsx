'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { InvestmentAllocationCard } from '@/components/clarifi/investments-summary'
import { useFinanceStore } from '@/lib/store/finance-store'
import { budgetProgress } from '@/lib/data/budget-monarch'
import { cardExpensesInMonth } from '@/lib/analytics/credit-card-insights'
import { DEFAULT_CREDIT_CARD_LIMIT } from '@/lib/data/credit-card-config'
import { cn } from '@/lib/utils'

/**
 * Blocos opcionais do painel ("Adicionar bloco"). Cada um resume uma tela que já existe,
 * só com dados registrados; quando não há dado, diz o que falta em vez de estimar.
 */

const brl = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)

const TITLE = 'font-display text-xl font-normal tracking-[-0.01em]'

function SeeAll({ href, label = 'Ver' }: { href: string; label?: string }) {
  return (
    <Link href={href}>
      <Button variant="ghost" size="sm" className="gap-1">
        {label}
        <ArrowRight className="h-4 w-4" />
      </Button>
    </Link>
  )
}

function Bar({ share, alert }: { share: number; alert?: boolean }) {
  return (
    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
      <div
        className={cn('h-full rounded-full', alert ? 'bg-signal' : 'bg-ink')}
        style={{ width: `${Math.min(100, Math.max(0, share * 100))}%` }}
      />
    </div>
  )
}

/** Orçamento do mês: as categorias mais perto (ou além) do valor orçado. */
export function BudgetMonthBlock() {
  const overrides = useFinanceStore((s) => s.budgetBudgetedByLineId)
  const transactions = useFinanceStore((s) => s.transactions)
  const lines = useMemo(() => budgetProgress(overrides, transactions, new Date()), [overrides, transactions])
  const budgeted = lines.reduce((s, l) => s + l.budgeted, 0)
  const actual = lines.reduce((s, l) => s + l.actual, 0)

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="min-w-0">
          <CardTitle className={TITLE}>Orçamento do mês</CardTitle>
          <CardDescription>
            {lines.length > 0 ? `${brl(actual)} gastos de ${brl(budgeted)} orçados` : 'Quanto já foi gasto do que você orçou'}
          </CardDescription>
        </div>
        <SeeAll href="/dashboard/orcamento" />
      </CardHeader>
      <CardContent>
        {lines.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum valor orçado ainda. Defina no Orçamento quanto pretende gastar em cada categoria.
          </p>
        ) : (
          <ul className="space-y-3.5">
            {lines.slice(0, 4).map((line) => {
              const over = line.actual > line.budgeted
              return (
                <li key={line.id}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-medium">{line.name}</span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      <span className={over ? 'text-signal' : 'text-foreground'}>{brl(line.actual)}</span> /{' '}
                      {brl(line.budgeted)}
                    </span>
                  </div>
                  <Bar share={line.budgeted > 0 ? line.actual / line.budgeted : 0} alert={over} />
                </li>
              )
            })}
          </ul>
        )}
        {lines.length > 4 ? (
          <p className="mt-3 text-xs text-muted-foreground">
            Mais {lines.length - 4} {lines.length - 4 === 1 ? 'categoria' : 'categorias'} no Orçamento.
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}

/** Cartão de crédito: fatura do mês, uso do limite e as últimas compras no cartão. */
export function CardMonthBlock() {
  const transactions = useFinanceStore((s) => s.transactions)
  const creditCardLimit = useFinanceStore((s) => s.creditCardLimit)
  const now = new Date()
  const month = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(now)
  const purchases = useMemo(() => cardExpensesInMonth(transactions, new Date()), [transactions])
  const invoice = purchases.reduce((s, t) => s + t.amount, 0)
  const limit = creditCardLimit > 0 ? creditCardLimit : DEFAULT_CREDIT_CARD_LIMIT
  const share = limit > 0 ? invoice / limit : 0
  const installments = purchases.filter((t) => t.cardInstallment && t.cardInstallment.total > 1).length

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="min-w-0">
          <CardTitle className={TITLE}>Cartão de crédito</CardTitle>
          <CardDescription>Fatura de {month}</CardDescription>
        </div>
        <SeeAll href="/dashboard/cartao" />
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tabular-nums tracking-tight">{brl(invoice)}</p>
        <div className="mt-1 flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
          <span>
            {Math.round(share * 100)}% do limite de {brl(limit)}
          </span>
          {installments > 0 ? (
            <span className="shrink-0">
              {installments} {installments === 1 ? 'compra parcelada' : 'compras parceladas'}
            </span>
          ) : null}
        </div>
        <Bar share={share} alert={share >= 0.85} />
        {purchases.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Nenhuma compra no cartão registrada neste mês.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border/60 text-sm">
            {purchases.slice(0, 3).map((t) => (
              <li key={t.id} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
                <span className="min-w-0 truncate">{t.description}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{brl(t.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

/** Investimentos: a mesma leitura de Patrimônio, com atalho para lá. */
export function InvestmentsBlock() {
  return (
    <InvestmentAllocationCard
      className="h-full"
      emptyHint="Cadastre suas aplicações em Patrimônio, no grupo Investimentos."
      footer={
        <Link
          href="/dashboard/patrimonio#investimentos"
          className="mt-4 inline-flex items-center gap-1 text-sm text-ink underline-offset-4 hover:underline"
        >
          Ver em Patrimônio
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      }
    />
  )
}
