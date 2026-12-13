import { suggestCategory } from '@/lib/import/categorize'
import { cleanDescription, dateKey, parseAmount, parseOfxDate } from '@/lib/import/parse-helpers'
import { IMPORT_MAX_ROWS, type ImportedRow, type ParseResult } from '@/lib/import/types'

/**
 * Lê extratos OFX (1.x em SGML e 2.x em XML), o formato que a maioria dos bancos brasileiros
 * exporta. Usa cada <STMTTRN>: data (DTPOSTED), valor (TRNAMT), id (FITID) e descrição (MEMO/NAME).
 * Extratos de cartão (<CCSTMTRS>) viram lançamentos no cartão de crédito.
 */

function field(block: string, tag: string): string {
  // SGML não fecha as tags de campo; XML fecha. Pega o texto até a próxima tag ou quebra de linha.
  const match = new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i').exec(block)
  return match ? decodeEntities(match[1].trim()) : ''
}

function decodeEntities(text: string) {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

export function isOfx(text: string) {
  return /OFXHEADER|<OFX>/i.test(text.slice(0, 2000))
}

export function parseOfx(text: string): ParseResult {
  const rows: ImportedRow[] = []
  const skipped: ParseResult['skipped'] = []
  const isCard = /<CCSTMTRS>/i.test(text)
  const account = field(text, 'ACCTID') || 'conta'
  const blocks = text.match(/<STMTTRN>[\s\S]*?<\/STMTTRN>/gi) ?? []
  const seen = new Map<string, number>()

  blocks.slice(0, IMPORT_MAX_ROWS).forEach((block, index) => {
    const date = parseOfxDate(field(block, 'DTPOSTED'))
    const value = parseAmount(field(block, 'TRNAMT'))
    if (!date) return skipped.push({ line: index + 1, reason: 'data ilegível' })
    if (value === null || value === 0) return skipped.push({ line: index + 1, reason: 'valor ilegível ou zero' })

    const description = cleanDescription(field(block, 'MEMO') || field(block, 'NAME'))
    const type = value < 0 ? 'expense' : 'income'
    const fitid = field(block, 'FITID')
    let importId = fitid
      ? `ofx:${account}:${fitid}`
      : `ofx:${account}:${dateKey(date)}:${value.toFixed(2)}:${description.toLowerCase()}`
    // Sem FITID, lançamentos idênticos no mesmo arquivo recebem um sufixo para não se anularem.
    const n = seen.get(importId) ?? 0
    seen.set(importId, n + 1)
    if (n > 0) importId = `${importId}#${n}`

    rows.push({
      importId,
      date,
      description,
      amount: Math.abs(value),
      type,
      category: suggestCategory(description, type),
      ...(isCard ? { paymentMethod: 'cartao_credito' as const } : {}),
    })
  })
  if (blocks.length > IMPORT_MAX_ROWS) {
    skipped.push({ line: IMPORT_MAX_ROWS + 1, reason: `limite de ${IMPORT_MAX_ROWS} lançamentos por arquivo` })
  }
  return { rows, skipped }
}
