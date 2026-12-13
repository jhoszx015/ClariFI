import { describe, expect, it } from 'vitest'
import type { AccountBucketsState } from '@/types'
import { computeNetWorth, listLinkableAccounts } from '@/lib/store/net-worth'
import { calculateDashboardSummary } from '@/lib/store/finance-store-utils'
import { tx } from '@/tests/factories'

function buckets(partial: Partial<AccountBucketsState> = {}): AccountBucketsState {
  return { cash: [], investments: [], vehicles: [], real_estate: [], other: [], ...partial }
}

const accounts = buckets({
  cash: [
    { id: 'cc', name: 'Conta corrente', amount: 1000 },
    { id: 'cheque', name: 'Cheque especial', amount: 200, kind: 'liability' },
  ],
  investments: [{ id: 'cdb', name: 'CDB', amount: 5000 }],
  vehicles: [{ id: 'car', name: 'Carro', amount: 30000 }],
  other: [{ id: 'fin', name: 'Financiamento', amount: 12000, kind: 'liability' }],
})

describe('computeNetWorth', () => {
  it('soma transações vinculadas ao saldo inicial da conta corrente', () => {
    const r = computeNetWorth({
      accountBuckets: accounts,
      transactions: [
        tx({ amount: 3000, type: 'income', accountId: 'cc', date: new Date(2026, 5, 5) }),
        tx({ amount: 500, type: 'expense', accountId: 'cc', date: new Date(2026, 5, 6) }),
      ],
    })
    expect(r.itemBalances.cc).toBe(3500)
    expect(r.movementsByAccount.cc).toBe(2500)
    expect(r.unassignedNet).toBe(0)
    expect(r.bucketTotals.cash).toBe(3300) // 3500 − 200 do passivo
    expect(r.assets).toBe(3500 + 5000 + 30000)
    expect(r.liabilities).toBe(12200)
    expect(r.netWorth).toBe(3500 + 5000 + 30000 - 12200)
    expect(r.liquidBalance).toBe(3300)
  })

  it('conta transações sem conta (e com conta inexistente) à parte, no saldo e no patrimônio', () => {
    const r = computeNetWorth({
      accountBuckets: accounts,
      transactions: [
        tx({ amount: 100, type: 'expense', date: new Date(2026, 5, 1) }),
        tx({ amount: 40, type: 'expense', accountId: 'apagada', date: new Date(2026, 5, 2) }),
        // Contas que não recebem transações (investimento, passivo) não absorvem o valor.
        tx({ amount: 60, type: 'expense', accountId: 'cdb', date: new Date(2026, 5, 3) }),
      ],
    })
    expect(r.unassignedNet).toBe(-200)
    expect(r.itemBalances.cdb).toBe(5000)
    expect(r.netWorth).toBe(1000 + 5000 + 30000 - 12200 - 200)
    expect(r.liquidBalance).toBe(800 - 200)
  })

  it('ignora transações posteriores à data de corte', () => {
    const r = computeNetWorth({
      accountBuckets: accounts,
      transactions: [tx({ amount: 999, type: 'income', accountId: 'cc', date: new Date(2026, 6, 1) })],
      at: new Date(2026, 5, 30, 23, 59),
    })
    expect(r.itemBalances.cc).toBe(1000)
  })

  it('só contas correntes que são ativos podem receber transações', () => {
    expect(listLinkableAccounts(accounts).map((a) => a.id)).toEqual(['cc'])
  })
})

describe('Dashboard e Contas usam a mesma regra', () => {
  it('o patrimônio do resumo é igual ao de computeNetWorth', () => {
    const transactions = [
      tx({ amount: 2000, type: 'income', accountId: 'cc', date: new Date(2026, 4, 5) }),
      tx({ amount: 300, type: 'expense', date: new Date(2026, 5, 2) }),
    ]
    const summary = calculateDashboardSummary(transactions, accounts, new Date(2026, 5, 15))
    const nw = computeNetWorth({ accountBuckets: accounts, transactions })
    expect(summary.totalBalance).toBe(nw.netWorth)
    expect(summary.liquidBalance).toBe(nw.liquidBalance)
    // Último ponto da série = patrimônio atual; o anterior não inclui a despesa de junho.
    expect(summary.patrimonyEvolution.at(-1)).toBe(nw.netWorth)
    expect(summary.patrimonyEvolution.at(-2)).toBe(nw.netWorth + 300)
  })

  it('sem contas cadastradas, o patrimônio continua sendo o saldo das transações', () => {
    const summary = calculateDashboardSummary(
      [tx({ amount: 500, type: 'income', date: new Date(2026, 5, 1) })],
      undefined,
      new Date(2026, 5, 15),
    )
    expect(summary.totalBalance).toBe(500)
  })
})
