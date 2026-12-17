/**
 * Logos das instituições em `public/banks/<id>.png`, todos no mesmo padrão: quadrado de 256 px,
 * sem margem transparente — ícone com o fundo da marca ou logo centralizado sobre branco.
 * Sem arquivo (ou se a imagem falhar), a interface mostra as iniciais na cor do banco (`BankLogo`).
 */
const BANK_IDS_WITH_LOGO = new Set([
  'nubank',
  'itau',
  'bradesco',
  'santander',
  'bb',
  'caixa',
  'inter',
  'c6',
  'xp',
  'btg',
  'rico',
  'clear',
])

/** Id do catálogo (`availableBanks`) inferido pelo nome exibido. */
export function inferBankInstitutionId(bankName: string): string | undefined {
  const n = bankName.toLowerCase()
  if (n.includes('nubank')) return 'nubank'
  if (n.includes('itau') || n.includes('itaú')) return 'itau'
  if (n.includes('bradesco')) return 'bradesco'
  if (n.includes('santander')) return 'santander'
  if (n.includes('banco do brasil')) return 'bb'
  if (n.includes('caixa')) return 'caixa'
  if (n.includes('inter')) return 'inter'
  if (n.includes('c6')) return 'c6'
  if (n.includes('xp')) return 'xp'
  if (n.includes('btg')) return 'btg'
  if (n.includes('rico')) return 'rico'
  if (n.includes('clear')) return 'clear'
  return undefined
}

/** Caminho do logo pelo id do catálogo ou, na falta dele, pelo nome exibido. */
export function resolveBankLogoUrl(params: { bankId?: string; bankName: string }): string | null {
  const byId = params.bankId?.toLowerCase()
  if (byId && BANK_IDS_WITH_LOGO.has(byId)) return `/banks/${byId}.png`
  const byName = inferBankInstitutionId(params.bankName)
  return byName && BANK_IDS_WITH_LOGO.has(byName) ? `/banks/${byName}.png` : null
}

/** Iniciais para o fallback: "Banco Inter" → "IN", "BTG Pactual" → "BP", "C6 Bank" → "CB". */
export function bankInitials(bankName: string): string {
  const words = bankName
    .replace(/^banco\s+(do\s+|da\s+)?/i, '')
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

/** Cor de texto legível sobre a cor da marca (contraste por luminância). */
export function readableTextOn(hex: string): '#ffffff' | '#111111' {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return '#ffffff'
  const n = parseInt(m[1], 16)
  const channel = (v: number) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const lum = 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
  return lum > 0.4 ? '#111111' : '#ffffff'
}
