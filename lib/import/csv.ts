import { suggestCategory } from '@/lib/import/categorize'
import { cleanDescription, dateKey, parseAmount, parseDate } from '@/lib/import/parse-helpers'
import { IMPORT_MAX_ROWS, type ImportedRow, type ParseResult } from '@/lib/import/types'

/**
 * Lê extratos em CSV. Cada banco usa colunas diferentes, então o leitor tenta reconhecer
 * Data, Descrição e Valor (ou Crédito/Débito) pelo nome; se não conseguir, a tela pede para a
 * pessoa escolher as colunas.
 */

export interface CsvTable {
  headers: string[]
  rows: string[][]
}

export interface CsvMapping {
  date: number
  description: number
  /** Coluna única de valor (negativo = saída). */
  amount?: number
  /** Ou colunas separadas de entrada e saída. */
  credit?: number
  debit?: number
}

function detectDelimiter(firstLine: string) {
  const counts = [';', ',', '\t'].map((d) => ({ d, n: splitLine(firstLine, d).length }))
  return counts.sort((a, b) => b.n - a.n)[0].d
}

function splitLine(line: string, delimiter: string): string[] {
  const out: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"'
        i++
      } else if (ch === '"') quoted = false
      else cur += ch
    } else if (ch === '"') quoted = true
    else if (ch === delimiter) {
      out.push(cur)
      cur = ''
    } else cur += ch
  }
  out.push(cur)
  return out.map((c) => c.trim())
}

export function parseCsvTable(text: string): CsvTable {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '')
  if (lines.length === 0) return { headers: [], rows: [] }
  // Alguns bancos colocam linhas de título antes do cabeçalho: usa a primeira linha que tenha uma coluna de data.
  let headerIndex = lines.findIndex((l) => /\b(data|date)\b/i.test(l))
  if (headerIndex < 0 || headerIndex > 10) headerIndex = 0
  const delimiter = detectDelimiter(lines[headerIndex])
  const headers = splitLine(lines[headerIndex], delimiter)
  const rows = lines
    .slice(headerIndex + 1, headerIndex + 1 + IMPORT_MAX_ROWS + 1)
    .map((l) => splitLine(l, delimiter))
  return { headers, rows }
}

function norm(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

function findColumn(headers: string[], names: string[]) {
  const normalized = headers.map(norm)
  for (const name of names) {
    const exact = normalized.findIndex((h) => h === name)
    if (exact >= 0) return exact
  }
  for (const name of names) {
    const partial = normalized.findIndex((h) => h.includes(name))
    if (partial >= 0) return partial
  }
  return undefined
}

/** Tenta reconhecer as colunas pelo nome. Retorna `null` se faltar data, descrição ou valor. */
export function detectCsvMapping(headers: string[]): CsvMapping | null {
  const date = findColumn(headers, ['data', 'date', 'data lancamento', 'data do lancamento', 'dt'])
  const description = findColumn(headers, [
    'descricao',
    'historico',
    'lancamento',
    'description',
    'estabelecimento',
    'memo',
    'titulo',
    'detalhe',
  ])
  const amount = findColumn(headers, ['valor', 'amount', 'quantia', 'valor (r$)'])
  const credit = findColumn(headers, ['credito', 'credit', 'entrada', 'entradas'])
  const debit = findColumn(headers, ['debito', 'debit', 'saida', 'saidas'])
  if (date === undefined || description === undefined) return null
  if (amount !== undefined && amount !== credit && amount !== debit) return { date, description, amount }
  if (credit !== undefined && debit !== undefined) return { date, description, credit, debit }
  if (amount !== undefined) return { date, description, amount }
  return null
}

export function csvToRows(
  table: CsvTable,
  mapping: CsvMapping,
  options: { invertSigns?: boolean } = {},
): ParseResult {
  const rows: ImportedRow[] = []
  const skipped: ParseResult['skipped'] = []
  const seen = new Map<string, number>()

  table.rows.slice(0, IMPORT_MAX_ROWS).forEach((cells, index) => {
    const line = index + 2 // +1 do cabeçalho, +1 para contar a partir de 1
    const date = parseDate(cells[mapping.date] ?? '')
    if (!date) return skipped.push({ line, reason: 'data ilegível' })

    let value: number | null
    if (mapping.amount !== undefined) {
      value = parseAmount(cells[mapping.amount] ?? '')
    } else {
      const credit = parseAmount(cells[mapping.credit ?? -1] ?? '') ?? 0
      const debit = parseAmount(cells[mapping.debit ?? -1] ?? '') ?? 0
      value = credit !== 0 ? Math.abs(credit) : debit !== 0 ? -Math.abs(debit) : null
    }
    if (value === null || value === 0) return skipped.push({ line, reason: 'valor ilegível ou zero' })
    if (options.invertSigns) value = -value

    const description = cleanDescription(cells[mapping.description] ?? '')
    // Linhas de saldo que alguns bancos incluem no extrato não são lançamentos.
    if (/^saldo\b/i.test(norm(description))) return skipped.push({ line, reason: 'linha de saldo' })

    const type = value < 0 ? 'expense' : 'income'
    const base = `csv:${dateKey(date)}:${value.toFixed(2)}:${norm(description)}`
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    rows.push({
      importId: n > 0 ? `${base}#${n}` : base,
      date,
      description,
      amount: Math.abs(value),
      type,
      category: suggestCategory(description, type),
    })
  })
  if (table.rows.length > IMPORT_MAX_ROWS) {
    skipped.push({ line: IMPORT_MAX_ROWS + 2, reason: `limite de ${IMPORT_MAX_ROWS} lançamentos por arquivo` })
  }
  return { rows, skipped }
}
