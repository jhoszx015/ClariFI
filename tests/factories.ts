import type { Goal, Transaction, TransactionCategory } from '@/types'

let seq = 0

export function tx(
  partial: Partial<Transaction> & { amount: number; date: Date },
): Transaction {
  seq += 1
  return {
    id: `t${seq}`,
    description: `Transação ${seq}`,
    type: 'expense',
    category: 'outros' as TransactionCategory,
    ...partial,
  }
}

export function goal(partial: Partial<Goal> & { targetAmount: number; deadline: Date }): Goal {
  seq += 1
  return {
    id: `g${seq}`,
    name: `Meta ${seq}`,
    currentAmount: 0,
    category: 'outros' as Goal['category'],
    createdAt: new Date(2026, 0, 1),
    ...partial,
  }
}
