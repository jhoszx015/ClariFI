import { describe, expect, it } from 'vitest'
import { parseOfx, isOfx } from '@/lib/import/ofx'
import { csvToRows, detectCsvMapping, parseCsvTable } from '@/lib/import/csv'
import { decodeStatement, parseAmount, parseDate } from '@/lib/import/parse-helpers'
import { suggestCategory } from '@/lib/import/categorize'
import { classifyImportRows } from '@/lib/import/duplicates'
import { tx } from '@/tests/factories'

const OFX_SGML = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
CHARSET:1252

<OFX>
<BANKMSGSRSV1><STMTTRNRS><STMTRS>
<BANKACCTFROM><BANKID>0341<ACCTID>12345-6</BANKACCTFROM>
<BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261203120000[-3:BRT]
<TRNAMT>-52,90
<FITID>A001
<MEMO>Padaria São João
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261205
<TRNAMT>5000.00
<FITID>A002
<NAME>SALARIO EMPRESA
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>2026XX05
<TRNAMT>-10.00
<FITID>A003
<MEMO>Data quebrada
</STMTTRN>
</BANKTRANLIST>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`

describe('parseAmount / parseDate', () => {
  it.each([
    ['1.234,56', 1234.56],
    ['-50,00', -50],
    ['R$ 1.234,56', 1234.56],
    ['(12,30)', -12.3],
    ['1,234.56', 1234.56],
    ['-12.5', -12.5],
    ['1.234', 1234],
    ['50,00-', -50],
    ['abc', null],
  ])('%s → %s', (raw, expected) => {
    expect(parseAmount(raw)).toBe(expected)
  })

  it('lê datas brasileiras e ISO ao meio-dia local, e rejeita datas impossíveis', () => {
    expect(parseDate('03/12/2026')).toEqual(new Date(2026, 11, 3, 12))
    expect(parseDate('03/12/26')).toEqual(new Date(2026, 11, 3, 12))
    expect(parseDate('2026-12-03')).toEqual(new Date(2026, 11, 3, 12))
    expect(parseDate('31/02/2026')).toBeNull()
    expect(parseDate('ontem')).toBeNull()
  })
})

describe('parseOfx', () => {
  it('lê OFX 1.x (SGML) com acentos em Windows-1252', () => {
    const bytes = Uint8Array.from(OFX_SGML, (c) => c.charCodeAt(0)) // latin1, como os bancos exportam
    const text = decodeStatement(bytes)
    expect(isOfx(text)).toBe(true)
    const { rows, skipped } = parseOfx(text)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({
      importId: 'ofx:12345-6:A001',
      description: 'Padaria São João',
      amount: 52.9,
      type: 'expense',
      category: 'alimentacao',
    })
    expect(rows[0].date).toEqual(new Date(2026, 11, 3, 12))
    expect(rows[1]).toMatchObject({ type: 'income', amount: 5000, category: 'salario' })
    expect(skipped).toEqual([{ line: 3, reason: 'data ilegível' }])
  })

  it('marca extrato de cartão (CCSTMTRS) como lançamento no cartão', () => {
    const ofx = `<OFX><CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS><CCACCTFROM><ACCTID>9999</ACCTID></CCACCTFROM>
<BANKTRANLIST><STMTTRN><DTPOSTED>20261210</DTPOSTED><TRNAMT>-89.90</TRNAMT><FITID>X1</FITID><MEMO>NETFLIX.COM</MEMO></STMTTRN></BANKTRANLIST>
</CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1></OFX>`
    const { rows } = parseOfx(ofx)
    expect(rows[0]).toMatchObject({ paymentMethod: 'cartao_credito', category: 'assinaturas', amount: 89.9 })
  })
})

describe('CSV', () => {
  it('reconhece colunas, separador ";" e valores brasileiros, ignorando linhas de saldo', () => {
    const csv = `Extrato conta corrente
Data;Lançamento;Valor (R$);Saldo
01/12/2026;SALDO ANTERIOR;;1.000,00
02/12/2026;"UBER *TRIP";-23,50;976,50
05/12/2026;PIX RECEBIDO;150,00;1.126,50
05/12/2026;PIX RECEBIDO;150,00;1.276,50`
    const table = parseCsvTable(csv)
    const mapping = detectCsvMapping(table.headers)
    expect(mapping).toEqual({ date: 0, description: 1, amount: 2 })
    const { rows, skipped } = csvToRows(table, mapping!)
    expect(rows.map((r) => [r.description, r.type, r.amount, r.category])).toEqual([
      ['UBER *TRIP', 'expense', 23.5, 'transporte'],
      ['PIX RECEBIDO', 'income', 150, 'outros'],
      ['PIX RECEBIDO', 'income', 150, 'outros'],
    ])
    // Lançamentos idênticos no mesmo arquivo recebem ids diferentes.
    expect(new Set(rows.map((r) => r.importId)).size).toBe(3)
    expect(skipped[0].line).toBe(2)
  })

  it('aceita colunas separadas de crédito e débito', () => {
    const table = parseCsvTable('date,description,credit,debit\n2026-12-01,Mercado Livre,,199.90\n2026-12-02,Reembolso,50.00,')
    const mapping = detectCsvMapping(table.headers)
    expect(mapping).toEqual({ date: 0, description: 1, credit: 2, debit: 3 })
    const { rows } = csvToRows(table, mapping!)
    expect(rows.map((r) => [r.type, r.amount, r.category])).toEqual([
      ['expense', 199.9, 'compras'],
      ['income', 50, 'outros'],
    ])
  })

  it('pode inverter sinais (faturas que listam gastos como positivos)', () => {
    const table = parseCsvTable('Data;Descrição;Valor\n03/12/2026;Farmácia;45,00')
    const { rows } = csvToRows(table, detectCsvMapping(table.headers)!, { invertSigns: true })
    expect(rows[0]).toMatchObject({ type: 'expense', category: 'saude' })
  })

  it('retorna null quando não reconhece as colunas', () => {
    expect(detectCsvMapping(['col1', 'col2', 'col3'])).toBeNull()
  })
})

describe('suggestCategory', () => {
  it('compara palavras inteiras, sem acento', () => {
    expect(suggestCategory('CONTA DE AGUA', 'expense')).toBe('moradia')
    expect(suggestCategory('Pedido aguardando', 'expense')).toBe('outros')
    expect(suggestCategory('MERCADO LIVRE', 'expense')).toBe('compras')
    expect(suggestCategory('Supermercado Dia', 'expense')).toBe('alimentacao')
  })
})

describe('classifyImportRows', () => {
  it('separa já importados e possíveis duplicatas de lançamentos manuais', () => {
    const table = parseCsvTable('Data;Descrição;Valor\n03/12/2026;Farmácia;-45,00\n04/12/2026;Cinema;-30,00\n05/12/2026;Livro;-60,00')
    const { rows } = csvToRows(table, detectCsvMapping(table.headers)!)
    const existing = [
      tx({ amount: 45, date: new Date(2026, 11, 3, 12), importId: rows[0].importId }),
      tx({ amount: 30, date: new Date(2026, 11, 5, 9) }), // manual, 1 dia depois
    ]
    expect(classifyImportRows(rows, existing)).toEqual(['already_imported', 'possible_duplicate', 'new'])
  })
})
