import type { RecurringTransaction, Transaction } from '@/types'

/** Limite de meses gerados de uma vez (evita criar centenas de lançamentos por engano). */
export const MAX_CATCH_UP_MONTHS = 24

export function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function parseMonthKey(key: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(key)
  if (!m) return null
  return { year: Number(m[1]), month: Number(m[2]) - 1 }
}

/** Data do lançamento no mês: o dia escolhido, ou o último dia em meses mais curtos. Meio-dia evita troca de dia por fuso. */
export function occurrenceDate(year: number, month: number, dayOfMonth: number) {
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  return new Date(year, month, Math.min(Math.max(1, dayOfMonth), daysInMonth), 12, 0, 0, 0)
}

export function recurringTransactionId(recurringId: string, key: string) {
  return `rec-${recurringId}-${key}`
}

/**
 * Gera as transações de cada lançamento recorrente cuja data já chegou e ainda não foi processada.
 * Datas futuras não são criadas antes do dia. Um mês processado não é gerado de novo,
 * então uma transação recorrente excluída pelo usuário não volta.
 */
export function generateDueRecurringTransactions(
  templates: RecurringTransaction[],
  now: Date = new Date(),
): { transactions: Transaction[]; templates: RecurringTransaction[] } {
  const created: Transaction[] = []
  const nextTemplates = templates.map((tpl) => {
    if (!tpl.active) return tpl
    const start = new Date(tpl.startDate)
    if (Number.isNaN(start.getTime())) return tpl

    const last = tpl.lastGeneratedMonth ? parseMonthKey(tpl.lastGeneratedMonth) : null
    let year = last ? last.year : start.getFullYear()
    let month = last ? last.month + 1 : start.getMonth()
    if (year < start.getFullYear() || (year === start.getFullYear() && month < start.getMonth())) {
      year = start.getFullYear()
      month = start.getMonth()
    }

    let lastProcessed = tpl.lastGeneratedMonth
    for (let i = 0; i < MAX_CATCH_UP_MONTHS; i++) {
      const date = occurrenceDate(year, month, tpl.dayOfMonth)
      if (date > now) break
      const key = monthKey(date)
      // No mês de início, um dia anterior à data de início não gera lançamento.
      if (date >= startOfDay(start)) {
        created.push({
          id: recurringTransactionId(tpl.id, key),
          description: tpl.description,
          amount: tpl.amount,
          type: tpl.type,
          category: tpl.category,
          date,
          recurringId: tpl.id,
          ...(tpl.accountId ? { accountId: tpl.accountId } : {}),
        })
      }
      lastProcessed = key
      month += 1
      if (month > 11) {
        month = 0
        year += 1
      }
    }
    return lastProcessed === tpl.lastGeneratedMonth ? tpl : { ...tpl, lastGeneratedMonth: lastProcessed }
  })
  return { transactions: created, templates: nextTemplates }
}

/** Ao retomar um lançamento pausado, não cria os meses em que ele ficou parado. */
export function lastMonthBeforeResume(current: string | undefined, now: Date = new Date()) {
  const previous = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1))
  if (!current) return previous
  return current > previous ? current : previous
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}
