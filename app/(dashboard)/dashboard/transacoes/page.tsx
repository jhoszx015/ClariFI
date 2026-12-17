'use client'

import { Suspense, useEffect, useState, useMemo, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useFinanceStore } from '@/lib/store/finance-store'
import { listLinkableAccounts } from '@/lib/store/net-worth'
import { ImpulseExplanation } from '@/components/clarifi/impulse-explanation'
import { DashboardPanelBack } from '@/components/clarifi/dashboard-panel-back'
import { FilterDateField } from '@/components/clarifi/filter-date-field'
import { categoryConfig } from '@/lib/data/app-config'
import type { AssetAccountItem, FinanceScope, TransactionCategory, TransactionType } from '@/types'
import { Switch } from '@/components/ui/switch'
import {
  Plus,
  Search,
  Filter,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Calendar,
  Pencil,
  Trash2,
  Lightbulb,
  Repeat,
  Pause,
  Play,
  FileUp,
} from 'lucide-react'
import Link from 'next/link'
import { buildTransactionPageInsights } from '@/lib/analytics/transaction-page-insights'

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value)
}

/** Data local no formato do input (yyyy-mm-dd). `toISOString` usaria UTC e trocaria o dia à noite. */
function toDateInputValue(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function todayDateInputValue() {
  return toDateInputValue(new Date())
}

/** Meio-dia local evita que o fuso horário mude o dia da transação. */
function fromDateInputValue(value: string) {
  return new Date(value + 'T12:00:00')
}

const NO_ACCOUNT = 'none'

function AccountSelectField({
  id,
  accounts,
  value,
  onChange,
}: {
  id: string
  accounts: AssetAccountItem[]
  value: string
  onChange: (value: string) => void
}) {
  if (accounts.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Para acompanhar o saldo de cada conta,{' '}
        <Link href="/dashboard/patrimonio" className="font-medium text-primary underline-offset-2 hover:underline">
          cadastre suas contas em Patrimônio
        </Link>{' '}
        e vincule as transações a elas.
      </p>
    )
  }
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Conta</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}>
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
  )
}

const categoryLabels: Record<TransactionCategory, string> = {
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

function TransactionsPageContent() {
  const searchParams = useSearchParams()
  const clearedAddQuery = useRef(false)
  const transactions = useFinanceStore((state) => state.transactions)
  const addTransaction = useFinanceStore((state) => state.addTransaction)
  const updateTransaction = useFinanceStore((state) => state.updateTransaction)
  const deleteTransaction = useFinanceStore((state) => state.deleteTransaction)
  const householdEnabled = useFinanceStore((state) => state.householdEnabled)
  const householdMembers = useFinanceStore((state) => state.householdMembers)
  const accountBuckets = useFinanceStore((state) => state.accountBuckets)
  const recurringTransactions = useFinanceStore((state) => state.recurringTransactions)
  const addRecurringTransaction = useFinanceStore((state) => state.addRecurringTransaction)
  const setRecurringTransactionActive = useFinanceStore((state) => state.setRecurringTransactionActive)
  const removeRecurringTransaction = useFinanceStore((state) => state.removeRecurringTransaction)
  const linkableAccounts = useMemo(() => listLinkableAccounts(accountBuckets), [accountBuckets])
  const accountNameById = useMemo(
    () => new Map(linkableAccounts.map((a) => [a.id, a.name])),
    [linkableAccounts],
  )
  
  const [searchTerm, setSearchTerm] = useState('')
  const [filterType, setFilterType] = useState<TransactionType | 'all'>('all')
  const [filterCategory, setFilterCategory] = useState<TransactionCategory | 'all'>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [isAddModalOpen, setIsAddModalOpen] = useState(() => searchParams.get('add') === '1')
  const [editingId, setEditingId] = useState<string | null>(null)

  useEffect(() => {
    if (clearedAddQuery.current) return
    if (searchParams.get('add') !== '1') return
    clearedAddQuery.current = true
    window.history.replaceState({}, '', '/dashboard/transacoes')
  }, [searchParams])

  // Aplica ?categoria=... da URL ao filtro sempre que o parâmetro muda (ajuste durante o render).
  const categoriaParam = searchParams.get('categoria')
  const [appliedCategoriaParam, setAppliedCategoriaParam] = useState<string | null>(null)
  if (categoriaParam !== appliedCategoriaParam) {
    setAppliedCategoriaParam(categoriaParam)
    if (categoriaParam && CATEGORY_PARAM_SET.has(categoriaParam as TransactionCategory)) {
      setFilterCategory(categoriaParam as TransactionCategory)
    }
  }
  
  // New transaction form state
  const [newTransaction, setNewTransaction] = useState({
    description: '',
    amount: '',
    type: 'expense' as TransactionType,
    category: 'outros' as TransactionCategory,
    scope: 'personal' as FinanceScope,
    participantId: 'user-me',
    date: todayDateInputValue(),
    accountId: NO_ACCOUNT,
    repeatMonthly: false,
  })

  const [editTransaction, setEditTransaction] = useState({
    description: '',
    amount: '',
    type: 'expense' as TransactionType,
    category: 'outros' as TransactionCategory,
    date: todayDateInputValue(),
    accountId: NO_ACCOUNT,
    isCard: false,
  })

  const filteredTransactions = useMemo(() => {
    return transactions.filter((transaction) => {
      const matchesSearch = transaction.description
        .toLowerCase()
        .includes(searchTerm.toLowerCase())
      const matchesType = filterType === 'all' || transaction.type === filterType
      const matchesCategory =
        filterCategory === 'all' || transaction.category === filterCategory
      const matchesDateRange =
        (!dateFrom || new Date(transaction.date) >= new Date(dateFrom)) &&
        (!dateTo || new Date(transaction.date) <= new Date(dateTo + 'T23:59:59'))
      return matchesSearch && matchesType && matchesCategory && matchesDateRange
    })
  }, [transactions, searchTerm, filterType, filterCategory, dateFrom, dateTo])

  const handleAddTransaction = () => {
    if (!newTransaction.description || !newTransaction.amount) return
    const amount = parseFloat(newTransaction.amount)
    if (!Number.isFinite(amount) || amount <= 0) return
    const accountId =
      newTransaction.accountId !== NO_ACCOUNT && accountNameById.has(newTransaction.accountId)
        ? newTransaction.accountId
        : undefined

    if (newTransaction.repeatMonthly) {
      // O modelo recorrente cria esta primeira transação (se a data já chegou) e as dos meses seguintes.
      addRecurringTransaction({
        description: newTransaction.description,
        amount,
        type: newTransaction.type,
        category: newTransaction.category,
        startDate: fromDateInputValue(newTransaction.date),
        accountId,
      })
    } else {
      addTransaction({
        description: newTransaction.description,
        amount,
        type: newTransaction.type,
        category: newTransaction.category,
        date: fromDateInputValue(newTransaction.date),
        ...(accountId ? { accountId } : {}),
        ...(householdEnabled && newTransaction.type === 'expense'
          ? {
              scope: newTransaction.scope,
              participantId:
                newTransaction.scope === 'household' ? newTransaction.participantId : undefined,
            }
          : {}),
      })
    }
    
    setNewTransaction({
      description: '',
      amount: '',
      type: 'expense',
      category: 'outros',
      scope: 'personal',
      participantId: 'user-me',
      date: todayDateInputValue(),
      accountId: newTransaction.accountId,
      repeatMonthly: false,
    })
    setIsAddModalOpen(false)
  }

  const handleStartEdit = (id: string) => {
    const transaction = transactions.find((t) => t.id === id)
    if (!transaction) return
    setEditTransaction({
      description: transaction.description,
      amount: String(transaction.amount),
      type: transaction.type,
      category: transaction.category,
      date: toDateInputValue(new Date(transaction.date)),
      accountId: transaction.accountId ?? NO_ACCOUNT,
      isCard: transaction.paymentMethod === 'cartao_credito',
    })
    setEditingId(id)
  }

  const handleUpdateTransaction = () => {
    if (!editingId || !editTransaction.description || !editTransaction.amount) return
    const amount = parseFloat(editTransaction.amount)
    if (!Number.isFinite(amount) || amount <= 0) return
    updateTransaction(editingId, {
      description: editTransaction.description,
      amount,
      type: editTransaction.type,
      category: editTransaction.category,
      date: fromDateInputValue(editTransaction.date),
      ...(editTransaction.isCard
        ? {}
        : {
            accountId:
              editTransaction.accountId !== NO_ACCOUNT && accountNameById.has(editTransaction.accountId)
                ? editTransaction.accountId
                : undefined,
          }),
    })
    setEditingId(null)
  }

  const totalIncome = filteredTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0)
  
  const totalExpenses = filteredTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0)

  const txInsights = useMemo(() => buildTransactionPageInsights(transactions), [transactions])

  return (
    <div className="space-y-6">
      <DashboardPanelBack />
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-display tracking-[-0.015em] text-3xl font-normal text-foreground md:text-4xl">Transações</h1>
          <p className="text-muted-foreground">
            Histórico e categorias. Cada lançamento que você registra alimenta o painel, os alertas de
            entradas e saídas e as análises de consumo.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" className="gap-2">
          <Link href="/dashboard/importar">
            <FileUp className="h-4 w-4" />
            Importar extrato
          </Link>
        </Button>
        <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Nova transação
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Adicionar transação</DialogTitle>
              <DialogDescription>
                Registre uma nova receita ou despesa
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="description">Descrição</Label>
                <Input
                  id="description"
                  placeholder="Ex.: supermercado, salário…"
                  value={newTransaction.description}
                  onChange={(e) =>
                    setNewTransaction({ ...newTransaction, description: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="amount">Valor (R$)</Label>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  placeholder="0,00"
                  value={newTransaction.amount}
                  onChange={(e) =>
                    setNewTransaction({ ...newTransaction, amount: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="date">Data</Label>
                <Input
                  id="date"
                  type="date"
                  value={newTransaction.date}
                  onChange={(e) =>
                    setNewTransaction({ ...newTransaction, date: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tipo</Label>
                  <Select
                    value={newTransaction.type}
                    onValueChange={(value: TransactionType) =>
                      setNewTransaction({ ...newTransaction, type: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="income">Receita</SelectItem>
                      <SelectItem value="expense">Despesa</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Categoria</Label>
                  <Select
                    value={newTransaction.category}
                    onValueChange={(value: TransactionCategory) =>
                      setNewTransaction({ ...newTransaction, category: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(categoryLabels).map(([key, label]) => (
                        <SelectItem key={key} value={key}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <AccountSelectField
                id="new-account"
                accounts={linkableAccounts}
                value={newTransaction.accountId}
                onChange={(v) => setNewTransaction({ ...newTransaction, accountId: v })}
              />
              <div className="flex items-start justify-between gap-3 rounded-lg border border-border/60 p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="repeat-monthly">Repetir todo mês</Label>
                  <p className="text-xs text-muted-foreground">
                    Cria este lançamento automaticamente no mesmo dia de cada mês, a partir da data escolhida.
                  </p>
                </div>
                <Switch
                  id="repeat-monthly"
                  checked={newTransaction.repeatMonthly}
                  onCheckedChange={(on) => setNewTransaction({ ...newTransaction, repeatMonthly: on })}
                />
              </div>
              {householdEnabled && !newTransaction.repeatMonthly && newTransaction.type === 'expense' && (
                <div className="space-y-3 rounded-lg border border-border/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="scope-house">Despesa da casa (compartilhada)</Label>
                    <Switch
                      id="scope-house"
                      checked={newTransaction.scope === 'household'}
                      onCheckedChange={(on) =>
                        setNewTransaction({
                          ...newTransaction,
                          scope: on ? 'household' : 'personal',
                        })
                      }
                    />
                  </div>
                  {newTransaction.scope === 'household' && (
                    <div className="space-y-2">
                      <Label>Quem registrou</Label>
                      <Select
                        value={newTransaction.participantId}
                        onValueChange={(v) =>
                          setNewTransaction({ ...newTransaction, participantId: v })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {householdMembers.map((m) => (
                            <SelectItem key={m.id} value={m.id}>
                              {m.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAddModalOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleAddTransaction}>Adicionar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total de Receitas
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">
              {formatCurrency(totalIncome)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total de Despesas
            </CardTitle>
            <TrendingDown className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {formatCurrency(totalExpenses)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Saldo
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${totalIncome - totalExpenses >= 0 ? 'text-success' : 'text-destructive'}`}>
              {formatCurrency(totalIncome - totalExpenses)}
            </div>
          </CardContent>
        </Card>
      </div>

      {txInsights.lines.length > 0 && (
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Lightbulb className="h-5 w-5 text-primary" />
              Insights automáticos
            </CardTitle>
            <CardDescription>Com base no mês atual e no mês anterior</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground">
              {txInsights.lines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filtros
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Grade de 1–2 colunas até telas largas; numa linha só a partir de xl. */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:flex xl:flex-nowrap xl:items-center">
            <div className="relative sm:col-span-2 xl:min-w-[180px] xl:flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar transação…"
                className="pl-9"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Select
              value={filterType}
              onValueChange={(value: TransactionType | 'all') => setFilterType(value)}
            >
              <SelectTrigger className="w-full xl:w-[160px] xl:shrink-0">
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os tipos</SelectItem>
                <SelectItem value="income">Receitas</SelectItem>
                <SelectItem value="expense">Despesas</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={filterCategory}
              onValueChange={(value: TransactionCategory | 'all') => setFilterCategory(value)}
            >
              <SelectTrigger className="w-full xl:w-[180px] xl:shrink-0">
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as categorias</SelectItem>
                {Object.entries(categoryLabels).map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FilterDateField
              id="date-from"
              label="De"
              value={dateFrom}
              onChange={setDateFrom}
              className="w-full xl:w-[172px]"
            />
            <FilterDateField
              id="date-to"
              label="Até"
              value={dateTo}
              onChange={setDateTo}
              className="w-full xl:w-[172px]"
            />
          </div>
        </CardContent>
      </Card>

      {recurringTransactions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Repeat className="h-4 w-4" />
              Lançamentos recorrentes
            </CardTitle>
            <CardDescription>
              Criados automaticamente no dia de cada mês. Remover um modelo não apaga as transações já criadas.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {recurringTransactions.map((r) => (
              <div
                key={r.id}
                className="flex flex-col gap-2 rounded-lg border border-border/50 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {r.description}
                    {!r.active && <span className="ml-2 text-xs font-normal text-muted-foreground">(pausado)</span>}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <span className={r.type === 'income' ? 'text-primary' : 'text-foreground'}>
                      {r.type === 'income' ? '+' : '-'}
                      {formatCurrency(r.amount)}
                    </span>{' '}
                    · todo dia {r.dayOfMonth} · {categoryLabels[r.category]}
                    {r.accountId && accountNameById.has(r.accountId) ? ` · ${accountNameById.get(r.accountId)}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    onClick={() => setRecurringTransactionActive(r.id, !r.active)}
                  >
                    {r.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {r.active ? 'Pausar' : 'Retomar'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => removeRecurringTransaction(r.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span className="sr-only">Remover lançamento recorrente</span>
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Transactions List */}
      <Card>
        <CardHeader>
          <CardTitle>Histórico de transações</CardTitle>
          <CardDescription>
            {filteredTransactions.length} transações encontradas
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {filteredTransactions.length > 0 ? (
              filteredTransactions.map((transaction) => (
                <div
                  key={transaction.id}
                  className="flex flex-col gap-3 rounded-lg border border-border/50 p-4 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg sm:h-12 sm:w-12 ${
                        categoryConfig[transaction.category]?.bg || 'bg-muted'
                      }`}
                    >
                      <span className={categoryConfig[transaction.category]?.color || 'text-muted-foreground'}>
                        {transaction.type === 'income' ? (
                          <TrendingUp className="h-5 w-5" />
                        ) : (
                          <TrendingDown className="h-5 w-5" />
                        )}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="break-words font-medium">{transaction.description}</p>
                        {transaction.isImpulsive && (
                          <Badge
                            variant="outline"
                            className="gap-1 border-amber-500/50 text-xs text-amber-700 dark:text-amber-400"
                          >
                            <AlertTriangle className="h-3 w-3" />
                            Possível impulso
                          </Badge>
                        )}
                        {transaction.scope === 'household' && (
                          <Badge variant="outline" className="text-xs border-primary/40">
                            Casa
                          </Badge>
                        )}
                        {transaction.recurringId && (
                          <Badge variant="outline" className="gap-1 text-xs">
                            <Repeat className="h-3 w-3" />
                            Recorrente
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                        <Badge variant="secondary" className="text-xs">
                          {categoryLabels[transaction.category]}
                        </Badge>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {new Date(transaction.date).toLocaleDateString('pt-BR')}
                        </span>
                        {transaction.accountId && accountNameById.has(transaction.accountId) && (
                          <span className="hidden sm:inline">· {accountNameById.get(transaction.accountId)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {/* No celular: valor e ações numa linha abaixo da descrição; a partir de sm, à direita. */}
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 sm:block sm:shrink-0 sm:text-right">
                    <p
                      className={`text-lg font-semibold tabular-nums ${
                        transaction.type === 'income' ? 'text-primary' : 'text-foreground'
                      }`}
                    >
                      {transaction.type === 'income' ? '+' : '-'}
                      {formatCurrency(transaction.amount)}
                    </p>
                    <div className="order-last basis-full sm:order-none">
                      <ImpulseExplanation transaction={transaction} />
                    </div>
                    <div className="flex justify-end gap-2 sm:mt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Editar ${transaction.description}`}
                        onClick={() => handleStartEdit(transaction.id)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        aria-label={`Excluir ${transaction.description}`}
                        onClick={() => deleteTransaction(transaction.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-muted-foreground">
                <Search className="mx-auto h-12 w-12 opacity-30" />
                <p className="mt-4">Nenhuma transação encontrada</p>
                <p className="text-sm">Tente ajustar os filtros ou adicione uma nova transação</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={editingId !== null} onOpenChange={(open) => !open && setEditingId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar transação</DialogTitle>
            <DialogDescription>Atualize os dados da movimentação financeira.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-description">Descrição</Label>
              <Input
                id="edit-description"
                value={editTransaction.description}
                onChange={(e) =>
                  setEditTransaction((prev) => ({ ...prev, description: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-amount">Valor (R$)</Label>
              <Input
                id="edit-amount"
                type="number"
                step="0.01"
                value={editTransaction.amount}
                onChange={(e) =>
                  setEditTransaction((prev) => ({ ...prev, amount: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-date">Data</Label>
              <Input
                id="edit-date"
                type="date"
                value={editTransaction.date}
                onChange={(e) =>
                  setEditTransaction((prev) => ({ ...prev, date: e.target.value }))
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tipo</Label>
                <Select
                  value={editTransaction.type}
                  onValueChange={(value: TransactionType) =>
                    setEditTransaction((prev) => ({ ...prev, type: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="income">Receita</SelectItem>
                    <SelectItem value="expense">Despesa</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Categoria</Label>
                <Select
                  value={editTransaction.category}
                  onValueChange={(value: TransactionCategory) =>
                    setEditTransaction((prev) => ({ ...prev, category: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(categoryLabels).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {editTransaction.isCard ? (
              <p className="text-xs text-muted-foreground">
                Lançamento no cartão de crédito: não é vinculado a uma conta corrente.
              </p>
            ) : (
              <AccountSelectField
                id="edit-account"
                accounts={linkableAccounts}
                value={editTransaction.accountId}
                onChange={(v) => setEditTransaction((prev) => ({ ...prev, accountId: v }))}
              />
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingId(null)}>
              Cancelar
            </Button>
            <Button onClick={handleUpdateTransaction}>Salvar alterações</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

const CATEGORY_PARAM_SET = new Set<TransactionCategory>([
  'alimentacao',
  'transporte',
  'moradia',
  'saude',
  'lazer',
  'educacao',
  'compras',
  'assinaturas',
  'salario',
  'investimentos',
  'outros',
])

export default function TransactionsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
          Carregando transações…
        </div>
      }
    >
      <TransactionsPageContent />
    </Suspense>
  )
}
