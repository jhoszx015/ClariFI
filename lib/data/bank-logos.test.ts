import { describe, expect, it } from 'vitest'
import { bankInitials, readableTextOn, resolveBankLogoUrl } from '@/lib/data/bank-logos'
import { availableBanks } from '@/lib/data/app-config'

describe('logos dos bancos', () => {
  it('todo banco do catálogo tem logo no padrão /banks/<id>.png', () => {
    for (const bank of availableBanks) {
      expect(resolveBankLogoUrl({ bankId: bank.id, bankName: bank.name })).toBe(`/banks/${bank.id}.png`)
    }
  })

  it('reconhece pelo nome e devolve null para banco sem logo', () => {
    expect(resolveBankLogoUrl({ bankName: 'Itaú Unibanco' })).toBe('/banks/itau.png')
    expect(resolveBankLogoUrl({ bankName: 'Banco Desconhecido' })).toBeNull()
  })

  it('gera iniciais e cor de texto legível para o fallback', () => {
    expect(bankInitials('Banco Inter')).toBe('IN')
    expect(bankInitials('BTG Pactual')).toBe('BP')
    expect(bankInitials('Banco do Brasil')).toBe('BR')
    expect(readableTextOn('#FDDC00')).toBe('#111111')
    expect(readableTextOn('#001E62')).toBe('#ffffff')
  })
})
