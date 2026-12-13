import type { TransactionCategory, TransactionPaymentMethod, TransactionType } from '@/types'

/** Lançamento lido de um extrato, antes de virar transação. */
export interface ImportedRow {
  /** Identificador estável do lançamento no extrato (evita importar duas vezes). */
  importId: string
  date: Date
  description: string
  /** Sempre positivo; o sentido está em `type`. */
  amount: number
  type: TransactionType
  category: TransactionCategory
  paymentMethod?: TransactionPaymentMethod
}

export interface ParseResult {
  rows: ImportedRow[]
  /** Linhas ignoradas e o motivo (ex.: data ou valor ilegível). */
  skipped: { line: number; reason: string }[]
}

/** Limites para não travar o navegador com arquivos enormes. */
export const IMPORT_MAX_FILE_BYTES = 2 * 1024 * 1024
export const IMPORT_MAX_ROWS = 2000
