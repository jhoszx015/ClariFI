import { describe, expect, it } from 'vitest'
import type { RecurringTransaction } from '@/types'
import {
  MAX_CATCH_UP_MONTHS,
  generateDueRecurringTransactions,
  lastMonthBeforeResume,
  occurrenceDate,
} from '@/lib/store/recurring-transactions'

function template(partial: Partial<RecurringTransaction> = {}): RecurringTransaction {
  return {
    id: 'r1',
    description: 'Aluguel',
    amount: 1500,
    type: 'expense',
    category: 'moradia',
    dayOfMonth: 10,
    startDate: new Date(2026, 3, 10, 12),
    active: true,
    createdAt: new Date(2026, 3, 1),
    ...partial,
  }
}

describe('occurrenceDate', () => {
  it('usa o último dia em meses mais curtos', () => {
    expect(occurrenceDate(2026, 1, 31).getDate()).toBe(28)
    expect(occurrenceDate(2028, 1, 31).getDate()).toBe(29)
  })
})

describe('generateDueRecurringTransactions', () => {
  it('gera um lançamento por mês até hoje, sem datas futuras', () => {
    const { transactions, templates } = generateDueRecurringTransactions(
      [template({ accountId: 'cc' })],
      new Date(2026, 5, 9, 18), // 9 de junho: o de junho (dia 10) ainda não chegou
    )
    expect(transactions.map((t) => t.date.getMonth())).toEqual([3, 4])
    expect(transactions[0]).toMatchObject({ recurringId: 'r1', accountId: 'cc', amount: 1500, type: 'expense' })
    expect(templates[0].lastGeneratedMonth).toBe('2026-05')
  })

  it('é idempotente e não recria meses já processados (respeita exclusões)', () => {
    const now = new Date(2026, 5, 20)
    const first = generateDueRecurringTransactions([template()], now)
    expect(first.transactions).toHaveLength(3)
    const second = generateDueRecurringTransactions(first.templates, now)
    expect(second.transactions).toHaveLength(0)
    expect(second.templates[0]).toBe(first.templates[0])
  })

  it('não gera nada para modelos pausados', () => {
    const r = generateDueRecurringTransactions([template({ active: false })], new Date(2026, 5, 20))
    expect(r.transactions).toHaveLength(0)
  })

  it('limita a quantidade de meses gerados de uma vez', () => {
    const r = generateDueRecurringTransactions(
      [template({ startDate: new Date(2020, 0, 10, 12) })],
      new Date(2026, 5, 20),
    )
    expect(r.transactions).toHaveLength(MAX_CATCH_UP_MONTHS)
  })

  it('ids determinísticos por modelo e mês', () => {
    const r = generateDueRecurringTransactions([template()], new Date(2026, 3, 15))
    expect(r.transactions.map((t) => t.id)).toEqual(['rec-r1-2026-04'])
  })
})

describe('lastMonthBeforeResume', () => {
  it('pula os meses em que o lançamento ficou pausado', () => {
    expect(lastMonthBeforeResume('2026-01', new Date(2026, 5, 3))).toBe('2026-05')
    expect(lastMonthBeforeResume('2026-06', new Date(2026, 5, 3))).toBe('2026-06')
    expect(lastMonthBeforeResume(undefined, new Date(2026, 0, 3))).toBe('2025-12')
  })
})
