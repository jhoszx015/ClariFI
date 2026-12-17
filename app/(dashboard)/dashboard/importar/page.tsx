'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DashboardPanelBack } from '@/components/clarifi/dashboard-panel-back'
import { OpenFinanceNotice } from '@/components/clarifi/open-finance-notice'
import { useFinanceStore } from '@/lib/store/finance-store'
import { listLinkableAccounts } from '@/lib/store/net-worth'
import { decodeStatement } from '@/lib/import/parse-helpers'
import { isOfx, parseOfx } from '@/lib/import/ofx'
import { csvToRows, detectCsvMapping, parseCsvTable, type CsvMapping, type CsvTable } from '@/lib/import/csv'
import { classifyImportRows, type ImportRowStatus } from '@/lib/import/duplicates'
import { IMPORT_MAX_FILE_BYTES, type ImportedRow, type ParseResult } from '@/lib/import/types'
import type { Transaction, TransactionCategory } from '@/types'
import { FileUp, ShieldCheck, Upload, CheckCircle2 } from 'lucide-react'

const brl = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)

const CATEGORY_LABELS: Record<TransactionCategory, string> = {
  alimentacao: 'Alimentação',
  transporte: 'Transporte',
  moradia: 'Moradia',
  saude: 'Saúde',
  lazer: 'Lazer',
  educacao: 'Educação',
  compras: 'Compras',
  assinaturas: 'Assinaturas',
  salario: 'Salário',
  investimentos: 'Investimentos',
  outros: 'Outros',
}

const STATUS_LABEL: Record<ImportRowStatus, string> = {
  new: 'Novo',
  already_imported: 'Já importado',
  possible_duplicate: 'Possível duplicata',
}

const NO_ACCOUNT = 'none'
const NO_COLUMN = '-1'

type Source =
  | { kind: 'ofx'; result: ParseResult }
  | { kind: 'csv'; table: CsvTable; mapping: CsvMapping | null }

export default function ImportStatementPage() {
  const transactions = useFinanceStore((s) => s.transactions)
  const accountBuckets = useFinanceStore((s) => s.accountBuckets)
  const importTransactions = useFinanceStore((s) => s.importTransactions)
  const accounts = useMemo(() => listLinkableAccounts(accountBuckets), [accountBuckets])
  const fileInput = useRef<HTMLInputElement>(null)

  const [fileName, setFileName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [source, setSource] = useState<Source | null>(null)
  const [invertSigns, setInvertSigns] = useState(false)
  const [accountId, setAccountId] = useState(NO_ACCOUNT)
  /** Escolhas da pessoa por linha (marcada/desmarcada); sem escolha, vale o padrão do status. */
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [categories, setCategories] = useState<Record<string, TransactionCategory>>({})
  const [importedCount, setImportedCount] = useState<number | null>(null)

  const parsed: ParseResult | null = useMemo(() => {
    if (!source) return null
    if (source.kind === 'ofx') return source.result
    if (!source.mapping) return null
    return csvToRows(source.table, source.mapping, { invertSigns })
  }, [source, invertSigns])

  const rows = useMemo(() => parsed?.rows ?? [], [parsed])
  const statuses = useMemo(() => classifyImportRows(rows, transactions), [rows, transactions])

  const isChecked = (row: ImportedRow, status: ImportRowStatus) =>
    status === 'already_imported' ? false : (checked[row.importId] ?? status === 'new')

  const selected = rows.filter((row, i) => isChecked(row, statuses[i]))
  const selectedIncome = selected.filter((r) => r.type === 'income').reduce((s, r) => s + r.amount, 0)
  const selectedExpense = selected.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amount, 0)
  const hasCardRows = rows.some((r) => r.paymentMethod === 'cartao_credito')

  const reset = () => {
    setSource(null)
    setFileName(null)
    setChecked({})
    setCategories({})
    setInvertSigns(false)
    if (fileInput.current) fileInput.current.value = ''
  }

  const handleFile = async (file: File | undefined) => {
    setError(null)
    setImportedCount(null)
    setChecked({})
    setCategories({})
    setInvertSigns(false)
    if (!file) return
    if (file.size > IMPORT_MAX_FILE_BYTES) {
      setError('Arquivo grande demais (máximo de 2 MB). Exporte um período menor do extrato.')
      return
    }
    try {
      // O arquivo é lido só neste navegador; nada é enviado a servidores.
      const text = decodeStatement(await file.arrayBuffer())
      setFileName(file.name)
      if (isOfx(text)) {
        const result = parseOfx(text)
        if (result.rows.length === 0) {
          setError('Não encontramos lançamentos neste arquivo OFX.')
          setSource(null)
          return
        }
        setSource({ kind: 'ofx', result })
        return
      }
      const table = parseCsvTable(text)
      if (table.headers.length < 2 || table.rows.length === 0) {
        setError('Formato não reconhecido. Use um extrato OFX ou CSV exportado pelo seu banco.')
        setSource(null)
        return
      }
      setSource({ kind: 'csv', table, mapping: detectCsvMapping(table.headers) })
    } catch {
      setError('Não foi possível ler o arquivo.')
      setSource(null)
    }
  }

  const setCsvColumn = (key: 'date' | 'description' | 'amount', value: string) => {
    if (source?.kind !== 'csv') return
    const index = Number(value)
    const current = source.mapping ?? { date: -1, description: -1, amount: -1 }
    const next: CsvMapping =
      key === 'amount'
        ? { date: current.date, description: current.description, amount: index }
        : { ...current, [key]: index }
    setSource({ ...source, mapping: next })
    setChecked({})
  }

  const handleImport = () => {
    const payload: Omit<Transaction, 'id'>[] = selected.map((row) => ({
      description: row.description,
      amount: row.amount,
      type: row.type,
      category: categories[row.importId] ?? row.category,
      date: row.date,
      importId: row.importId,
      ...(row.paymentMethod ? { paymentMethod: row.paymentMethod } : {}),
      ...(row.paymentMethod !== 'cartao_credito' && accountId !== NO_ACCOUNT ? { accountId } : {}),
    }))
    const count = importTransactions(payload)
    setImportedCount(count)
    toast.success(`${count} ${count === 1 ? 'lançamento importado' : 'lançamentos importados'}`)
    reset()
  }

  const csvMapping = source?.kind === 'csv' ? source.mapping : null
  const csvNeedsMapping =
    source?.kind === 'csv' &&
    (!csvMapping || csvMapping.date < 0 || csvMapping.description < 0 || (csvMapping.amount ?? 0) < 0)

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      <DashboardPanelBack />
      <div className="flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
          <FileUp className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="font-display tracking-[-0.015em] text-3xl font-normal">Importar extrato</h1>
          <p className="text-sm text-muted-foreground">
            Traga os lançamentos do seu banco a partir de um arquivo OFX ou CSV, sem digitar um por um.
          </p>
        </div>
      </div>

      {importedCount !== null && (
        <Card className="border-success/40 bg-success/5">
          <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-sm font-medium">
              <CheckCircle2 className="h-5 w-5 text-success" />
              {importedCount === 0
                ? 'Nenhum lançamento novo foi importado.'
                : `${importedCount} ${importedCount === 1 ? 'lançamento importado' : 'lançamentos importados'}.`}
            </p>
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/transacoes">Ver em Transações</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Escolha o arquivo</CardTitle>
          <CardDescription>
            No app ou site do seu banco, procure “exportar extrato” e escolha OFX (Money/Quicken) ou CSV/Excel
            em CSV.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <input
            ref={fileInput}
            id="statement-file"
            type="file"
            accept=".ofx,.qfx,.csv,.txt,text/csv,application/x-ofx"
            className="sr-only"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" className="gap-2" onClick={() => fileInput.current?.click()}>
              <Upload className="h-4 w-4" />
              Selecionar arquivo
            </Button>
            {fileName && <span className="text-sm text-muted-foreground">{fileName}</span>}
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5" />O arquivo é lido apenas neste navegador e não é enviado a nenhum
            servidor.
          </p>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      {source?.kind === 'csv' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Colunas do CSV</CardTitle>
            <CardDescription>
              {csvNeedsMapping
                ? 'Não reconhecemos todas as colunas. Indique qual é a data, a descrição e o valor.'
                : 'Confira as colunas reconhecidas.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {csvMapping?.credit !== undefined ? (
              <p className="text-sm text-muted-foreground">
                Valores lidos das colunas “{source.table.headers[csvMapping.credit]}” (entradas) e “
                {source.table.headers[csvMapping.debit ?? 0]}” (saídas).
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                {(
                  [
                    ['date', 'Data'],
                    ['description', 'Descrição'],
                    ['amount', 'Valor'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="space-y-1.5">
                    <Label>{label}</Label>
                    <Select
                      value={String(csvMapping?.[key] ?? NO_COLUMN)}
                      onValueChange={(v) => setCsvColumn(key, v)}
                    >
                      <SelectTrigger aria-label={`Coluna de ${label.toLowerCase()}`}>
                        <SelectValue placeholder="Escolha a coluna" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NO_COLUMN}>Escolha a coluna</SelectItem>
                        {source.table.headers.map((h, i) => (
                          <SelectItem key={`${h}-${i}`} value={String(i)}>
                            {h || `Coluna ${i + 1}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
            )}
            <div className="flex items-start justify-between gap-3 rounded-lg border border-border/60 p-3">
              <div className="space-y-0.5">
                <Label htmlFor="invert-signs">Inverter sinais</Label>
                <p className="text-xs text-muted-foreground">
                  Use se as despesas aparecerem como receitas (algumas faturas de cartão listam gastos como valores
                  positivos).
                </p>
              </div>
              <Switch id="invert-signs" checked={invertSigns} onCheckedChange={setInvertSigns} />
            </div>
          </CardContent>
        </Card>
      )}

      {parsed && rows.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">2. Revise antes de importar</CardTitle>
            <CardDescription>
              Ajuste as categorias sugeridas e desmarque o que não quiser trazer. Lançamentos já importados são
              ignorados; possíveis duplicatas de lançamentos que você digitou vêm desmarcadas.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {accounts.length > 0 && !rows.every((r) => r.paymentMethod === 'cartao_credito') ? (
              <div className="max-w-xs space-y-1.5">
                <Label htmlFor="import-account">Conta do extrato</Label>
                <Select value={accountId} onValueChange={setAccountId}>
                  <SelectTrigger id="import-account">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_ACCOUNT}>Sem conta vinculada</SelectItem>
                    {accounts.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            {hasCardRows && (
              <p className="text-xs text-muted-foreground">
                Extrato de cartão de crédito: os lançamentos entram como compras no cartão.
              </p>
            )}

            <div className="divide-y divide-border/60 rounded-lg border border-border/60">
              {rows.map((row, i) => {
                const status = statuses[i]
                const isOn = isChecked(row, status)
                return (
                  <div
                    key={row.importId}
                    className={`flex flex-col gap-2 p-3 sm:flex-row sm:items-center ${status === 'already_imported' ? 'opacity-60' : ''}`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <Checkbox
                        checked={isOn}
                        disabled={status === 'already_imported'}
                        onCheckedChange={(v) => setChecked((prev) => ({ ...prev, [row.importId]: v === true }))}
                        aria-label={`Importar ${row.description}`}
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{row.description}</p>
                        <p className="text-xs text-muted-foreground">
                          {row.date.toLocaleDateString('pt-BR')}
                          {status !== 'new' && (
                            <Badge
                              variant="outline"
                              className={`ml-2 text-[10px] ${status === 'possible_duplicate' ? 'border-amber-500/50 text-amber-700 dark:text-amber-400' : ''}`}
                            >
                              {STATUS_LABEL[status]}
                            </Badge>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 pl-7 sm:pl-0">
                      <Select
                        value={categories[row.importId] ?? row.category}
                        onValueChange={(v) =>
                          setCategories((prev) => ({ ...prev, [row.importId]: v as TransactionCategory }))
                        }
                        disabled={status === 'already_imported'}
                      >
                        <SelectTrigger className="h-8 w-[150px] text-xs" aria-label="Categoria">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                            <SelectItem key={key} value={key}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <span
                        className={`w-28 text-right text-sm font-semibold tabular-nums ${row.type === 'income' ? 'text-primary' : 'text-foreground'}`}
                      >
                        {row.type === 'income' ? '+' : '-'}
                        {brl(row.amount)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>

            {parsed.skipped.length > 0 && (
              <details className="text-xs text-muted-foreground">
                <summary className="cursor-pointer">
                  {parsed.skipped.length} {parsed.skipped.length === 1 ? 'linha ignorada' : 'linhas ignoradas'}
                </summary>
                <ul className="mt-1 list-disc pl-5">
                  {parsed.skipped.slice(0, 50).map((s) => (
                    <li key={`${s.line}-${s.reason}`}>
                      {source?.kind === 'ofx' ? 'Lançamento' : 'Linha'} {s.line}: {s.reason}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <div className="flex flex-col gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                {selected.length} selecionados · entradas {brl(selectedIncome)} · saídas {brl(selectedExpense)}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={reset}>
                  Cancelar
                </Button>
                <Button onClick={handleImport} disabled={selected.length === 0}>
                  Importar {selected.length} {selected.length === 1 ? 'lançamento' : 'lançamentos'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {source?.kind === 'csv' && !csvNeedsMapping && parsed && rows.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nenhum lançamento válido com as colunas escolhidas. Confira a data e o valor.
        </p>
      )}

      <OpenFinanceNotice />
    </div>
  )
}
