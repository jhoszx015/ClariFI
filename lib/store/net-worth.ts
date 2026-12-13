import type { AccountBucketsState, AssetAccountItem, AssetBucketKey, Transaction } from '@/types'
import { DEFAULT_BUCKET_ORDER } from '@/types'

/**
 * Regra única de saldo e patrimônio do ClariFi, usada pelo Dashboard, por Contas e por Investimentos.
 *
 * - Contas de "Dinheiro e conta corrente" (ativos) recebem transações: saldo atual =
 *   saldo inicial informado + receitas − despesas vinculadas à conta.
 * - Bens e dívidas das outras categorias valem o valor informado pelo usuário.
 * - Transações sem conta vinculada (inclusive as de cartão de crédito) entram num total à parte,
 *   "movimentações sem conta", que também conta no saldo e no patrimônio. Assim quem só registra
 *   transações continua vendo o mesmo número de antes.
 */

export function isLinkableAccount(item: AssetAccountItem, bucket: AssetBucketKey) {
  return bucket === 'cash' && item.kind !== 'liability'
}

/** Contas que podem receber transações, na ordem em que aparecem em Contas. */
export function listLinkableAccounts(buckets: AccountBucketsState): AssetAccountItem[] {
  return buckets.cash.filter((item) => isLinkableAccount(item, 'cash'))
}

function signedTransactionAmount(t: Transaction) {
  const amount = Number.isFinite(t.amount) ? t.amount : 0
  return t.type === 'income' ? amount : -amount
}

export interface NetWorthBreakdown {
  /** Valor atual de cada item (positivo; o sinal de passivo é aplicado nos totais). */
  itemBalances: Record<string, number>
  /** Soma das transações vinculadas a cada conta. */
  movementsByAccount: Record<string, number>
  /** Saldo líquido das transações sem conta vinculada (pode ser negativo). */
  unassignedNet: number
  /** Total com sinal por categoria (passivos subtraem). Não inclui `unassignedNet`. */
  bucketTotals: Record<AssetBucketKey, number>
  /** Soma dos ativos cadastrados. */
  assets: number
  /** Soma das dívidas cadastradas. */
  liabilities: number
  /** Dinheiro disponível: contas de "Dinheiro e conta corrente" + movimentações sem conta. */
  liquidBalance: number
  /** Patrimônio líquido: ativos − dívidas + movimentações sem conta. */
  netWorth: number
}

export function computeNetWorth(params: {
  accountBuckets: AccountBucketsState
  transactions: Transaction[]
  /** Considera só transações até este instante (para séries históricas). */
  at?: Date
}): NetWorthBreakdown {
  const { accountBuckets, transactions, at } = params
  const linkableIds = new Set(listLinkableAccounts(accountBuckets).map((a) => a.id))

  const movementsByAccount: Record<string, number> = {}
  let unassignedNet = 0
  for (const t of transactions) {
    if (at && new Date(t.date) > at) continue
    const signed = signedTransactionAmount(t)
    if (t.accountId && linkableIds.has(t.accountId)) {
      movementsByAccount[t.accountId] = (movementsByAccount[t.accountId] ?? 0) + signed
    } else {
      unassignedNet += signed
    }
  }

  const itemBalances: Record<string, number> = {}
  const bucketTotals = {} as Record<AssetBucketKey, number>
  let assets = 0
  let liabilities = 0
  for (const bucket of DEFAULT_BUCKET_ORDER) {
    let bucketTotal = 0
    for (const item of accountBuckets[bucket]) {
      const base = Number.isFinite(item.amount) ? item.amount : 0
      const balance = isLinkableAccount(item, bucket) ? base + (movementsByAccount[item.id] ?? 0) : base
      itemBalances[item.id] = round2(balance)
      if (item.kind === 'liability') {
        liabilities += balance
        bucketTotal -= balance
      } else {
        assets += balance
        bucketTotal += balance
      }
    }
    bucketTotals[bucket] = round2(bucketTotal)
  }

  return {
    itemBalances,
    movementsByAccount,
    unassignedNet: round2(unassignedNet),
    bucketTotals,
    assets: round2(assets),
    liabilities: round2(liabilities),
    liquidBalance: round2(bucketTotals.cash + unassignedNet),
    netWorth: round2(assets - liabilities + unassignedNet),
  }
}

function round2(value: number) {
  return Math.round(value * 100) / 100
}
