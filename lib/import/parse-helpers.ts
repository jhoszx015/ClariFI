/** Funções de leitura comuns a OFX e CSV. */

/**
 * Decodifica o arquivo. Extratos brasileiros costumam vir em Windows-1252 (ex.: OFX com
 * `CHARSET:1252`); tenta UTF-8 primeiro e cai para Windows-1252 se houver bytes inválidos.
 */
export function decodeStatement(bytes: ArrayBuffer | Uint8Array): string {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  const head = new TextDecoder('latin1').decode(data.slice(0, 1024))
  if (/CHARSET:\s*1252|encoding="(windows-1252|iso-8859-1)"/i.test(head)) {
    return new TextDecoder('windows-1252').decode(data)
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data).replace(/^﻿/, '')
  } catch {
    return new TextDecoder('windows-1252').decode(data)
  }
}

/**
 * Converte valores como "1.234,56", "-50,00", "R$ 1.234,56", "(12,30)", "1,234.56" e "-12.5".
 * Retorna `null` quando não é um número.
 */
export function parseAmount(raw: string): number | null {
  let s = raw.trim().replace(/R\$|\s| /g, '')
  if (!s) return null
  let negative = false
  if (/^\(.*\)$/.test(s)) {
    negative = true
    s = s.slice(1, -1)
  }
  if (s.endsWith('-')) {
    negative = true
    s = s.slice(0, -1)
  }
  if (s.startsWith('-')) {
    negative = !negative
    s = s.slice(1)
  } else if (s.startsWith('+')) {
    s = s.slice(1)
  }
  if (!/^[\d.,]+$/.test(s)) return null
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lastComma >= 0 && lastDot >= 0) {
    // O separador que aparece por último é o decimal.
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  } else if (lastComma >= 0) {
    s = s.replace(/\./g, '').replace(',', '.')
  } else if (lastDot >= 0 && /^\d{1,3}(\.\d{3})+$/.test(s)) {
    // "1.234" ou "1.234.567": pontos de milhar.
    s = s.replace(/\./g, '')
  }
  const value = Number(s)
  if (!Number.isFinite(value)) return null
  return negative ? -value : value
}

/** Datas "dd/mm/aaaa", "dd/mm/aa", "dd-mm-aaaa", "aaaa-mm-dd" (com ou sem hora). Meio-dia local. */
export function parseDate(raw: string): Date | null {
  const s = raw.trim()
  let y: number, m: number, d: number
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s)
  if (match) {
    y = Number(match[1])
    m = Number(match[2])
    d = Number(match[3])
  } else {
    match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/.exec(s)
    if (!match) return null
    d = Number(match[1])
    m = Number(match[2])
    y = Number(match[3])
    if (y < 100) y += 2000
  }
  return makeDate(y, m, d)
}

/** Data OFX: AAAAMMDD[HHMMSS[.XXX]][[-3:BRT]]. Usa só o dia, ao meio-dia local. */
export function parseOfxDate(raw: string): Date | null {
  const match = /^(\d{4})(\d{2})(\d{2})/.exec(raw.trim())
  if (!match) return null
  return makeDate(Number(match[1]), Number(match[2]), Number(match[3]))
}

function makeDate(y: number, m: number, d: number): Date | null {
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null
  const date = new Date(y, m - 1, d, 12, 0, 0, 0)
  if (date.getMonth() !== m - 1) return null // 31/02 etc.
  return date
}

export function cleanDescription(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 140) || 'Lançamento importado'
}

export function dateKey(date: Date) {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`
}
