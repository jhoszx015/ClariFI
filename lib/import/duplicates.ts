import type { Transaction } from '@/types'
import type { ImportedRow } from '@/lib/import/types'

export type ImportRowStatus = 'new' | 'already_imported' | 'possible_duplicate'

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Compara cada linha do extrato com as transações existentes:
 * - `already_imported`: mesmo identificador de uma importação anterior (não importa de novo);
 * - `possible_duplicate`: lançamento manual com mesmo tipo e valor, até 1 dia de diferença
 *   (desmarcado por padrão; a pessoa decide).
 */
export function classifyImportRows(rows: ImportedRow[], existing: Transaction[]): ImportRowStatus[] {
  const importedIds = new Set(existing.flatMap((t) => (t.importId ? [t.importId] : [])))
  const manual = existing.filter((t) => !t.importId)
  return rows.map((row) => {
    if (importedIds.has(row.importId)) return 'already_imported'
    const match = manual.some(
      (t) =>
        t.type === row.type &&
        Math.abs(t.amount - row.amount) < 0.005 &&
        Math.abs(new Date(t.date).getTime() - row.date.getTime()) <= DAY_MS + 60 * 60 * 1000,
    )
    return match ? 'possible_duplicate' : 'new'
  })
}
