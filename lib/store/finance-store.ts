import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type {
  Transaction,
  Goal,
  Alert,
  CoachRecommendation,
  BankConnection,
  ConsumptionRestriction,
  TransactionCategory,
  HouseholdMember,
  BehaviorHistoryPoint,
  HouseholdInvite,
  AccountBucketsState,
  AssetBucketKey,
  CreditCardAccount,
  RecurringTransaction,
  AiShareLogEntry,
} from '@/types'
import { DEFAULT_BUCKET_ORDER } from '@/types'
import { buildMonthlyInsights } from '@/lib/analytics/finance-insights'
import { computeDynamicBehavior } from '@/lib/analytics/behavior-dynamic'
import {
  createEmptyFinanceDataFields,
  createDefaultHouseholdMembers,
} from '@/lib/store/finance-empty-state'
import {
  createPerUserFinanceStorage,
  migrateLegacyGlobalFinanceStorage,
  setActiveFinanceUserId,
  setFinancePersistWritesEnabled,
} from '@/lib/store/finance-user-persist'
import {
  calculateDashboardSummary,
  toDateOrFallback,
  type DashboardSummary,
} from '@/lib/store/finance-store-utils'
import {
  generateDueRecurringTransactions,
  lastMonthBeforeResume,
} from '@/lib/store/recurring-transactions'
import { BUDGET_LINE_IDS } from '@/lib/data/budget-monarch'
import { assessImpulse, impulseFields, reassessAllImpulses } from '@/lib/analytics/impulse-detector'
import {
  inferBankInstitutionId,
  resolveBankLogoUrl,
} from '@/lib/data/bank-logos'

function normalizeBucketOrder(bo: unknown): AssetBucketKey[] {
  if (!Array.isArray(bo)) return [...DEFAULT_BUCKET_ORDER]
  const filtered = bo.filter((k): k is AssetBucketKey =>
    DEFAULT_BUCKET_ORDER.includes(k as AssetBucketKey),
  )
  return [...filtered, ...DEFAULT_BUCKET_ORDER.filter((k) => !filtered.includes(k))]
}

/**
 * Normaliza um cartão salvo e descarta dados sensíveis (número completo, CVC)
 * que versões antigas gravavam no localStorage.
 */
function sanitizeStoredCreditCard(raw: unknown): CreditCardAccount {
  const c = (raw ?? {}) as Record<string, unknown>
  const fromLast4 = typeof c.lastFourDigits === 'string' ? c.lastFourDigits : ''
  const fromNumber = typeof c.cardNumber === 'string' ? c.cardNumber : ''
  const last4 = (fromLast4 || fromNumber).replace(/\D/g, '').slice(-4).padStart(4, '0')
  return {
    id: String(c.id ?? `cc-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`),
    name: typeof c.name === 'string' && c.name.trim() ? c.name : 'Cartão',
    lastFourDigits: last4,
    expiry: typeof c.expiry === 'string' && /^\d{2}\/\d{2}$/.test(c.expiry) ? c.expiry : '12/30',
    createdAt: toDateOrFallback(c.createdAt),
  }
}

function formatAlertAmount(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function createTransactionAlert(transaction: Transaction): Alert {
  const isIncome = transaction.type === 'income'
  const amount = formatAlertAmount(transaction.amount)
  return {
    id: `${Date.now()}-tx-${transaction.id}`,
    type: isIncome ? 'success' : 'info',
    category: 'transaction',
    title: isIncome ? `Entrada de ${amount}` : `Saída de ${amount}`,
    message: '',
    createdAt: new Date(),
    isRead: false,
    actionUrl: '/dashboard/transacoes',
  }
}

function normalizeAccountBuckets(ab: unknown): AccountBucketsState {
  const a = (ab ?? {}) as Partial<AccountBucketsState>
  return {
    cash: Array.isArray(a.cash) ? a.cash : [],
    investments: Array.isArray(a.investments) ? a.investments : [],
    vehicles: Array.isArray(a.vehicles) ? a.vehicles : [],
    real_estate: Array.isArray(a.real_estate) ? a.real_estate : [],
    other: Array.isArray(a.other) ? a.other : [],
  }
}

interface FinanceState {
  // Data
  transactions: Transaction[]
  goals: Goal[]
  alerts: Alert[]
  recommendations: CoachRecommendation[]
  bankConnections: BankConnection[]
  restrictions: ConsumptionRestriction[]
  focusModeEnabled: boolean
  /** Trava: regra de espera (ex.: 48h) antes de compras não essenciais — modelo de negócio */
  purchaseDelayRuleEnabled: boolean
  /** Limite mensal por categoria de despesa (R$) */
  categoryLimits: Partial<Record<TransactionCategory, number>>

  /** Modo compartilhado: casal/família */
  householdEnabled: boolean
  householdName: string
  householdMembers: HouseholdMember[]
  householdInvites: HouseholdInvite[]

  /** Série diária (máx. um ponto por dia) para evolução do perfil dinâmico. */
  behaviorHistory: BehaviorHistoryPoint[]

  /** Contas agrupadas (dinheiro / investimentos / veículos) — UI estilo Monarch. */
  accountBuckets: AccountBucketsState
  /** Ordem de exibição das categorias na tela Contas (arrastar para reordenar). */
  bucketOrder: AssetBucketKey[]
  /** Valores orçados por linha do orçamento (id da linha em `BUDGET_TEMPLATE`). */
  budgetBudgetedByLineId: Record<string, number>
  /** Limite do cartão principal (R$), configurável pelo usuário. */
  creditCardLimit: number
  /** Cartões de crédito cadastrados na aba Cartão. */
  creditCards: CreditCardAccount[]
  /** Renda mensal esperada para referência no orçamento (R$). */
  expectedMonthlyIncome: number
  /** Meses com fatura marcada como paga (`YYYY-MM`). */
  invoicePaidMonths: string[]
  /** Lançamentos que se repetem todo mês. */
  recurringTransactions: RecurringTransaction[]
  addRecurringTransaction: (input: {
    description: string
    amount: number
    type: Transaction['type']
    category: TransactionCategory
    startDate: Date
    accountId?: string
  }) => void
  setRecurringTransactionActive: (id: string, active: boolean) => void
  /** Remove o modelo; as transações já criadas continuam no histórico. */
  removeRecurringTransaction: (id: string) => void
  /** Cria as transações recorrentes cuja data já chegou. */
  applyRecurringTransactions: (now?: Date) => void
  /** Registro do que foi enviado ao provedor de IA (mais recentes primeiro). */
  aiShareLog: AiShareLogEntry[]
  addAiShareLogEntry: (entry: Omit<AiShareLogEntry, 'id' | 'sentAt'>) => void
  clearAiShareLog: () => void
  setCreditCardLimit: (limit: number) => void
  addCreditCard: (card: { name: string; lastFourDigits: string; expiry: string }) => void
  updateCreditCard: (
    id: string,
    updates: Partial<{ name: string; lastFourDigits: string; expiry: string }>,
  ) => void
  removeCreditCard: (id: string) => void
  setExpectedMonthlyIncome: (value: number) => void
  markInvoicePaid: (monthKey: string) => void
  setBudgetLineBudgeted: (lineId: string, budgeted: number) => void
  resetBudgetOverrides: () => void
  reorderBuckets: (orderedKeys: AssetBucketKey[]) => void
  moveAccountBetweenBuckets: (params: {
    itemId: string
    from: AssetBucketKey
    to: AssetBucketKey
    toIndex?: number
  }) => void
  reorderAccountsInBucket: (bucket: AssetBucketKey, orderedIds: string[]) => void
  addAccountItem: (
    bucket: AssetBucketKey,
    item: { name: string; amount: number; kind?: 'asset' | 'liability' },
  ) => void
  updateAccountItem: (
    bucket: AssetBucketKey,
    itemId: string,
    updates: Partial<{ name: string; amount: number; kind?: 'asset' | 'liability' }>,
  ) => void
  removeAccountItem: (bucket: AssetBucketKey, itemId: string) => void

  /** Usuário dono dos dados em memória / persistência atual. */
  activeUserId: string | null
  financeHydrated: boolean
  bindToUser: (userId: string | null) => Promise<void>

  // Dashboard summary
  dashboardSummary: DashboardSummary
  getMonthlyInsights: (referenceDate?: Date) => ReturnType<typeof buildMonthlyInsights>
  
  // Transaction actions
  addTransaction: (transaction: Omit<Transaction, 'id'>) => void
  /**
   * Adiciona lançamentos de um extrato. Ignora os que já foram importados (mesmo `importId`).
   * Retorna quantos foram adicionados.
   */
  importTransactions: (transactions: Omit<Transaction, 'id'>[]) => number
  updateTransaction: (id: string, updates: Partial<Omit<Transaction, 'id'>>) => void
  deleteTransaction: (id: string) => void
  
  // Goal actions
  addGoal: (goal: Omit<Goal, 'id' | 'createdAt'>) => void
  updateGoal: (id: string, updates: Partial<Goal>) => void
  deleteGoal: (id: string) => void
  contributeToGoal: (id: string, amount: number) => void
  
  // Alert actions
  markAlertAsRead: (id: string) => void
  dismissAlert: (id: string) => void
  ensureIntelligentAlerts: (referenceDate?: Date) => void
  
  // Recommendation actions
  /** Registra uma recomendação do Coach como feita (as recomendações em si são calculadas dos dados). */
  markRecommendationActioned: (recommendation: CoachRecommendation) => void
  
  // Bank connection actions
  /** Remove conexões simuladas salvas por versões antigas (não há conexão real disponível). */
  disconnectBank: (id: string) => void
  
  // Consumption control actions
  toggleRestriction: (id: string) => void
  addRestriction: (restriction: Omit<ConsumptionRestriction, 'id'>) => void
  removeRestriction: (id: string) => void
  toggleFocusMode: () => void
  setPurchaseDelayRule: (enabled: boolean) => void
  setCategoryLimit: (category: TransactionCategory, limit: number | null) => void
  getExpenseInMonthForCategory: (category: TransactionCategory, referenceDate?: Date) => number

  setHouseholdEnabled: (enabled: boolean) => void
  setHouseholdName: (name: string) => void
  setHouseholdMembers: (members: HouseholdMember[]) => void
  createHouseholdInvite: (email?: string) => HouseholdInvite
  updateHouseholdInviteStatus: (id: string, status: HouseholdInvite['status']) => void
  /** Registra snapshot do dia para gráficos de evolução (idempotente no mesmo dia). */
  recordBehaviorSnapshot: () => void

  // Impulse detection
  detectImpulse: (transaction: Transaction) => ReturnType<typeof assessImpulse>
}

export const useFinanceStore = create<FinanceState>()(
  persist(
    (set, get) => ({
      ...createEmptyFinanceDataFields(),
      activeUserId: null,
      financeHydrated: false,

      bindToUser: async (userId) => {
        const state = get()
        if (userId === state.activeUserId && state.financeHydrated) return

        setFinancePersistWritesEnabled(false)
        setActiveFinanceUserId(userId)

        if (!userId) {
          set({
            ...createEmptyFinanceDataFields(),
            dashboardSummary: calculateDashboardSummary([]),
            activeUserId: null,
            financeHydrated: true,
          })
          setFinancePersistWritesEnabled(true)
          return
        }

        const switchingUser = userId !== state.activeUserId
        if (switchingUser) {
          set({
            ...createEmptyFinanceDataFields(),
            dashboardSummary: calculateDashboardSummary([]),
            activeUserId: userId,
            financeHydrated: false,
          })
          migrateLegacyGlobalFinanceStorage(userId)
        }

        try {
          await useFinanceStore.persist.rehydrate()
        } catch (error) {
          console.error('[ClariFI] Falha ao carregar dados financeiros:', error)
        } finally {
          setFinancePersistWritesEnabled(true)
          set({ financeHydrated: true, activeUserId: userId })
        }
        get().applyRecurringTransactions()
      },
      creditCardLimit: 5000,
      creditCards: [],
      expectedMonthlyIncome: 0,
      invoicePaidMonths: [],
      recurringTransactions: [],
      aiShareLog: [],
      addAiShareLogEntry: (entry) => {
        const full: AiShareLogEntry = {
          ...entry,
          id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          sentAt: new Date(),
        }
        set((state) => ({ aiShareLog: [full, ...state.aiShareLog].slice(0, 20) }))
      },
      clearAiShareLog: () => set({ aiShareLog: [] }),
      addRecurringTransaction: ({ description, amount, type, category, startDate, accountId }) => {
        const trimmed = description.trim()
        const start = new Date(startDate)
        if (!trimmed || !Number.isFinite(amount) || amount <= 0 || Number.isNaN(start.getTime())) return
        const template: RecurringTransaction = {
          id: `rt-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          description: trimmed,
          amount,
          type,
          category,
          dayOfMonth: start.getDate(),
          startDate: start,
          ...(accountId ? { accountId } : {}),
          active: true,
          createdAt: new Date(),
        }
        set((state) => ({ recurringTransactions: [...state.recurringTransactions, template] }))
        get().applyRecurringTransactions()
      },
      setRecurringTransactionActive: (id, active) => {
        set((state) => ({
          recurringTransactions: state.recurringTransactions.map((r) =>
            r.id !== id || r.active === active
              ? r
              : {
                  ...r,
                  active,
                  ...(active ? { lastGeneratedMonth: lastMonthBeforeResume(r.lastGeneratedMonth) } : {}),
                },
          ),
        }))
        if (active) get().applyRecurringTransactions()
      },
      removeRecurringTransaction: (id) => {
        set((state) => ({
          recurringTransactions: state.recurringTransactions.filter((r) => r.id !== id),
        }))
      },
      applyRecurringTransactions: (now = new Date()) => {
        const state = get()
        if (state.recurringTransactions.length === 0) return
        const result = generateDueRecurringTransactions(state.recurringTransactions, now)
        const existingIds = new Set(state.transactions.map((t) => t.id))
        const fresh = result.transactions.filter((t) => !existingIds.has(t.id))
        const templatesChanged = result.templates.some((t, i) => t !== state.recurringTransactions[i])
        if (fresh.length === 0 && !templatesChanged) return
        set((s) => {
          const nextTransactions = [...fresh, ...s.transactions].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
          )
          return {
            recurringTransactions: result.templates,
            transactions: nextTransactions,
            dashboardSummary: calculateDashboardSummary(nextTransactions, s.accountBuckets),
          }
        })
      },
      setCreditCardLimit: (limit) => {
        const v = Math.max(0, Number(limit))
        if (!Number.isFinite(v)) return
        set({ creditCardLimit: v })
      },
      addCreditCard: ({ name, lastFourDigits, expiry }) => {
        const trimmed = name.trim()
        const last4 = lastFourDigits.replace(/\D/g, '')
        const expiryNorm = expiry.trim()
        if (!trimmed || last4.length !== 4 || !/^\d{2}\/\d{2}$/.test(expiryNorm)) {
          return
        }
        const id = `cc-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
        const card: CreditCardAccount = {
          id,
          name: trimmed,
          lastFourDigits: last4,
          expiry: expiryNorm,
          createdAt: new Date(),
        }
        set((state) => ({
          creditCards: [...state.creditCards, card],
        }))
      },
      updateCreditCard: (id, updates) => {
        set((state) => ({
          creditCards: state.creditCards.map((c) => {
            if (c.id !== id) return c
            const next = { ...c }
            if (updates.name !== undefined) {
              const trimmed = updates.name.trim()
              if (trimmed) next.name = trimmed
            }
            if (updates.lastFourDigits !== undefined) {
              const last4 = updates.lastFourDigits.replace(/\D/g, '')
              if (last4.length === 4) next.lastFourDigits = last4
            }
            if (updates.expiry !== undefined) {
              const expiryNorm = updates.expiry.trim()
              if (/^\d{2}\/\d{2}$/.test(expiryNorm)) next.expiry = expiryNorm
            }
            return next
          }),
        }))
      },
      removeCreditCard: (id) => {
        set((state) => ({
          creditCards: state.creditCards.filter((c) => c.id !== id),
        }))
      },
      setExpectedMonthlyIncome: (value) => {
        const v = Math.max(0, Number(value))
        if (!Number.isFinite(v)) return
        set({ expectedMonthlyIncome: v })
      },
      markInvoicePaid: (monthKey) => {
        set((state) => ({
          invoicePaidMonths: state.invoicePaidMonths.includes(monthKey)
            ? state.invoicePaidMonths
            : [...state.invoicePaidMonths, monthKey],
        }))
      },
      setBudgetLineBudgeted: (lineId, budgeted) => {
        const v = Math.max(0, Number(budgeted))
        if (!Number.isFinite(v)) return
        set((state) => ({
          budgetBudgetedByLineId: { ...state.budgetBudgetedByLineId, [lineId]: v },
        }))
      },
      resetBudgetOverrides: () => set({ budgetBudgetedByLineId: {} }),
      reorderBuckets: (orderedKeys) => {
        const valid = orderedKeys.filter((k) => DEFAULT_BUCKET_ORDER.includes(k))
        if (valid.length !== DEFAULT_BUCKET_ORDER.length || new Set(valid).size !== DEFAULT_BUCKET_ORDER.length) {
          return
        }
        set({ bucketOrder: valid })
      },
      moveAccountBetweenBuckets: ({ itemId, from, to, toIndex }) => {
        if (from === to) return
        set((state) => {
          const fromList = [...state.accountBuckets[from]]
          const idx = fromList.findIndex((x) => x.id === itemId)
          if (idx === -1) return state
          const [item] = fromList.splice(idx, 1)
          const toList = [...state.accountBuckets[to]]
          const insertAt =
            toIndex === undefined ? toList.length : Math.max(0, Math.min(toList.length, toIndex))
          toList.splice(insertAt, 0, item)
          const accountBuckets = {
            ...state.accountBuckets,
            [from]: fromList,
            [to]: toList,
          }
          return {
            accountBuckets,
            dashboardSummary: calculateDashboardSummary(state.transactions, accountBuckets),
          }
        })
      },
      reorderAccountsInBucket: (bucket, orderedIds) => {
        set((state) => {
          const list = state.accountBuckets[bucket]
          const map = new Map(list.map((x) => [x.id, x]))
          const next = orderedIds.map((id) => map.get(id)).filter(Boolean) as typeof list
          return {
            accountBuckets: { ...state.accountBuckets, [bucket]: next },
          }
        })
      },
      addAccountItem: (bucket, { name, amount, kind }) => {
        const id = `ab-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
        set((state) => {
          const accountBuckets = {
            ...state.accountBuckets,
            [bucket]: [
              ...state.accountBuckets[bucket],
              {
                id,
                name: name.trim(),
                amount: Math.max(0, amount),
                ...(kind ? { kind } : {}),
              },
            ],
          }
          return {
            accountBuckets,
            dashboardSummary: calculateDashboardSummary(state.transactions, accountBuckets),
          }
        })
      },
      updateAccountItem: (bucket, itemId, updates) => {
        set((state) => {
          const accountBuckets = {
            ...state.accountBuckets,
            [bucket]: state.accountBuckets[bucket].map((row) =>
              row.id === itemId
                ? {
                    ...row,
                    ...(updates.name !== undefined ? { name: updates.name.trim() } : {}),
                    ...(updates.amount !== undefined ? { amount: Math.max(0, updates.amount) } : {}),
                    ...(updates.kind !== undefined ? { kind: updates.kind } : {}),
                  }
                : row,
            ),
          }
          return {
            accountBuckets,
            dashboardSummary: calculateDashboardSummary(state.transactions, accountBuckets),
          }
        })
      },
      removeAccountItem: (bucket, itemId) => {
        set((state) => {
          const accountBuckets = {
            ...state.accountBuckets,
            [bucket]: state.accountBuckets[bucket].filter((row) => row.id !== itemId),
          }
          // Transações e recorrências da conta removida passam a "sem conta vinculada".
          const transactions = state.transactions.map((t) => {
            if (t.accountId !== itemId) return t
            const next = { ...t }
            delete next.accountId
            return next
          })
          const recurringTransactions = state.recurringTransactions.map((r) => {
            if (r.accountId !== itemId) return r
            const next = { ...r }
            delete next.accountId
            return next
          })
          return {
            accountBuckets,
            transactions,
            recurringTransactions,
            dashboardSummary: calculateDashboardSummary(transactions, accountBuckets),
          }
        })
      },
      dashboardSummary: calculateDashboardSummary([]),
      getMonthlyInsights: (referenceDate) =>
        buildMonthlyInsights({
          transactions: get().transactions,
          // Previsão de saldo parte do dinheiro disponível, não de bens como imóveis e veículos.
          totalBalance: get().dashboardSummary.liquidBalance,
          referenceDate,
        }),

      getExpenseInMonthForCategory: (category, referenceDate = new Date()) => {
        const y = referenceDate.getFullYear()
        const m = referenceDate.getMonth()
        return get()
          .transactions.filter(
            (t) =>
              t.type === 'expense' &&
              t.category === category &&
              new Date(t.date).getFullYear() === y &&
              new Date(t.date).getMonth() === m,
          )
          .reduce((sum, t) => sum + t.amount, 0)
      },

      setPurchaseDelayRule: (enabled) => set({ purchaseDelayRuleEnabled: enabled }),

      setCategoryLimit: (category, limit) => {
        set((state) => {
          const next = { ...state.categoryLimits }
          if (limit === null || limit <= 0) {
            delete next[category]
          } else {
            next[category] = limit
          }
          return { categoryLimits: next }
        })

      },

      setHouseholdEnabled: (enabled) => set({ householdEnabled: enabled }),
      setHouseholdName: (name) => set({ householdName: name }),
      setHouseholdMembers: (members) => set({ householdMembers: members }),
      createHouseholdInvite: (email) => {
        const id = `${Date.now()}-invite`
        const invite: HouseholdInvite = {
          id,
          email,
          link: `https://clarifi.app/invite/${id}`,
          status: 'pending',
          createdAt: new Date(),
        }
        set((state) => ({ householdInvites: [invite, ...state.householdInvites].slice(0, 20) }))
        return invite
      },
      updateHouseholdInviteStatus: (id, status) => {
        set((state) => ({
          householdInvites: state.householdInvites.map((i) => (i.id === id ? { ...i, status } : i)),
        }))
      },

      recordBehaviorSnapshot: () => {
        const s = get()
        const today = new Date().toISOString().slice(0, 10)
        const withoutToday = s.behaviorHistory.filter((h) => h.at.slice(0, 10) !== today)
        const snap = computeDynamicBehavior({
          transactions: s.transactions,
          goals: s.goals,
          previousSnapshots: withoutToday.map((h) => ({
            at: h.at,
            impulsivityIndex: h.impulsivityIndex,
            kind: h.kind,
          })),
        })
        const last = snap.history[snap.history.length - 1]
        if (!last) return
        const point: BehaviorHistoryPoint = {
          at: last.at,
          impulsivityIndex: last.impulsivityIndex,
          kind: last.kind,
        }
        set({
          behaviorHistory: [...withoutToday, point].slice(-24),
        })
      },

      // Transaction actions
      addTransaction: (transaction) => {
        const scope = transaction.scope ?? 'personal'
        const participantId =
          transaction.participantId ??
          (scope === 'household' ? 'user-me' : undefined)
        const newTransaction: Transaction = {
          ...transaction,
          scope,
          participantId,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        }
        
        Object.assign(newTransaction, impulseFields(get().detectImpulse(newTransaction)))

        const txAlert = createTransactionAlert(newTransaction)

        set((state) => {
          const nextTransactions = [newTransaction, ...state.transactions]
          return {
            transactions: nextTransactions,
            dashboardSummary: calculateDashboardSummary(nextTransactions, state.accountBuckets),
            alerts: [txAlert, ...state.alerts],
          }
        })
      },

      importTransactions: (incoming) => {
        const state = get()
        const known = new Set(state.transactions.flatMap((t) => (t.importId ? [t.importId] : [])))
        const stamp = Date.now()
        const fresh: Transaction[] = []
        incoming.forEach((t, i) => {
          if (!t.importId || known.has(t.importId)) return
          known.add(t.importId)
          fresh.push({ ...t, id: `imp-${stamp}-${i}` })
        })
        if (fresh.length === 0) return 0
        const combined = [...fresh, ...state.transactions]
        // Avalia os sinais de impulso já com o histórico completo (incluindo o extrato).
        const assessed = fresh.map((t) => ({ ...t, ...impulseFields(assessImpulse(t, combined)) }))
        const nextTransactions = [...assessed, ...state.transactions].sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
        )
        const alert: Alert = {
          id: `${stamp}-import`,
          type: 'info',
          category: 'transaction',
          title: `Extrato importado: ${fresh.length} ${fresh.length === 1 ? 'lançamento' : 'lançamentos'}`,
          message: '',
          createdAt: new Date(),
          isRead: false,
          actionUrl: '/dashboard/transacoes',
        }
        set({
          transactions: nextTransactions,
          dashboardSummary: calculateDashboardSummary(nextTransactions, state.accountBuckets),
          alerts: [alert, ...state.alerts],
        })
        return fresh.length
      },

      deleteTransaction: (id) => {
        set((state) => {
          const nextTransactions = state.transactions.filter((t) => t.id !== id)
          return {
            transactions: nextTransactions,
            dashboardSummary: calculateDashboardSummary(nextTransactions, state.accountBuckets),
          }
        })
      },

      updateTransaction: (id, updates) => {
        set((state) => {
          const nextTransactions = state.transactions.map((t) => {
            if (t.id !== id) return t
            const updated = { ...t, ...updates }
            // Valor, data, categoria ou tipo mudaram: reavalia o sinal de impulso.
            return { ...updated, ...impulseFields(assessImpulse(updated, state.transactions)) }
          })
          return {
            transactions: nextTransactions,
            dashboardSummary: calculateDashboardSummary(nextTransactions, state.accountBuckets),
          }
        })
      },

      // Goal actions
      addGoal: (goal) => {
        const newGoal: Goal = {
          ...goal,
          id: String(Date.now()),
          createdAt: new Date(),
        }
        set((state) => ({
          goals: [...state.goals, newGoal],
        }))
      },

      updateGoal: (id, updates) => {
        set((state) => ({
          goals: state.goals.map((g) =>
            g.id === id ? { ...g, ...updates } : g
          ),
        }))
      },

      deleteGoal: (id) => {
        set((state) => ({
          goals: state.goals.filter((g) => g.id !== id),
        }))
      },

      contributeToGoal: (id, amount) => {
        set((state) => ({
          goals: state.goals.map((g) =>
            g.id === id
              ? { ...g, currentAmount: g.currentAmount + amount }
              : g
          ),
        }))
      },

      // Alert actions
      markAlertAsRead: (id) => {
        set((state) => ({
          alerts: state.alerts.map((a) =>
            a.id === id ? { ...a, isRead: true } : a
          ),
        }))
      },

      dismissAlert: (id) => {
        set((state) => ({
          alerts: state.alerts.filter((a) => a.id !== id),
        }))
      },

      ensureIntelligentAlerts: () => {
        // Alertas automáticos limitados a entradas/saídas em addTransaction.
      },

      // Recommendation actions
      markRecommendationActioned: (recommendation) => {
        set((state) => ({
          recommendations: [
            { ...recommendation, isActioned: true, createdAt: new Date() },
            ...state.recommendations.filter((r) => r.id !== recommendation.id),
          ].slice(0, 50),
        }))
      },

      // Bank connection actions
      disconnectBank: (id) => {
        set((state) => ({
          bankConnections: state.bankConnections.filter((b) => b.id !== id),
        }))
      },

      // Consumption control actions
      toggleRestriction: (id) => {
        set((state) => ({
          restrictions: state.restrictions.map((r) =>
            r.id === id ? { ...r, isBlocked: !r.isBlocked } : r
          ),
        }))
      },

      addRestriction: (restriction) => {
        set((state) => ({
          restrictions: [{ ...restriction, id: String(Date.now()) }, ...state.restrictions],
        }))
      },

      removeRestriction: (id) => {
        set((state) => ({
          restrictions: state.restrictions.filter((r) => r.id !== id),
        }))
      },

      toggleFocusMode: () => {
        set((state) => ({ focusModeEnabled: !state.focusModeEnabled }))
      },

      // Impulse detection logic
      detectImpulse: (transaction) => assessImpulse(transaction, get().transactions),
    }),
    {
      name: 'clarifi-finance',
      storage: createJSONStorage(() => createPerUserFinanceStorage()),
      skipHydration: true,
      merge: (persisted, current) => {
        const empty = createEmptyFinanceDataFields()
        const p = (persisted ?? {}) as Partial<{
          transactions: Transaction[]
          goals: Goal[]
          alerts: Alert[]
          recommendations: CoachRecommendation[]
          bankConnections: BankConnection[]
          restrictions: ConsumptionRestriction[]
          focusModeEnabled: boolean
          purchaseDelayRuleEnabled: boolean
          categoryLimits: Partial<Record<TransactionCategory, number>>
          householdEnabled: boolean
          householdName: string
          householdMembers: HouseholdMember[]
          householdInvites: HouseholdInvite[]
          behaviorHistory: BehaviorHistoryPoint[]
          accountBuckets: AccountBucketsState
          bucketOrder: AssetBucketKey[]
          budgetBudgetedByLineId: Record<string, number>
          recurringTransactions: RecurringTransaction[]
          aiShareLog: AiShareLogEntry[]
        }>
        const normalizedTransactions = (p.transactions ?? empty.transactions).map((t) => ({
          ...t,
          date: toDateOrFallback(t.date),
        }))
        const normalizedGoals = (p.goals ?? empty.goals).map((g) => ({
          ...g,
          deadline: toDateOrFallback(g.deadline),
          createdAt: toDateOrFallback(g.createdAt),
        }))
        const normalizedAlerts = (p.alerts ?? empty.alerts)
          .filter((a) => a.category === 'transaction')
          .map((a) => ({
            ...a,
            createdAt: toDateOrFallback(a.createdAt),
          }))
        const normalizedRecommendations = (p.recommendations ?? empty.recommendations).map((r) => ({
          ...r,
          createdAt: toDateOrFallback(r.createdAt),
        }))
        const normalizedConnections = (p.bankConnections ?? empty.bankConnections).map((b) => {
          const institutionId = b.bankInstitutionId ?? inferBankInstitutionId(b.bankName)
          const resolved =
            resolveBankLogoUrl({
              bankId: institutionId,
              bankName: b.bankName,
            }) ?? b.bankLogo
          return {
            ...b,
            bankInstitutionId: institutionId,
            lastSync: toDateOrFallback(b.lastSync),
            bankLogo: resolved,
          }
        })
        const normalizedRecurring = (Array.isArray(p.recurringTransactions) ? p.recurringTransactions : []).map(
          (r) => ({
            ...r,
            startDate: toDateOrFallback(r.startDate),
            createdAt: toDateOrFallback(r.createdAt),
          }),
        )
        const normalizedBuckets = normalizeAccountBuckets(p.accountBuckets ?? empty.accountBuckets)
        const normalizedInvites = (p.householdInvites ?? empty.householdInvites).map((i) => ({
          ...i,
          createdAt: toDateOrFallback(i.createdAt),
        }))
        return {
          ...current,
          transactions: normalizedTransactions,
          goals: normalizedGoals,
          alerts: normalizedAlerts,
          recommendations: normalizedRecommendations,
          bankConnections: normalizedConnections,
          restrictions: p.restrictions ?? empty.restrictions,
          focusModeEnabled: p.focusModeEnabled ?? empty.focusModeEnabled,
          purchaseDelayRuleEnabled: p.purchaseDelayRuleEnabled ?? empty.purchaseDelayRuleEnabled,
          categoryLimits: p.categoryLimits ?? empty.categoryLimits,
          householdName: p.householdName ?? empty.householdName,
          householdMembers:
            p.householdMembers && p.householdMembers.length > 0
              ? p.householdMembers
              : createDefaultHouseholdMembers(),
          householdInvites: normalizedInvites,
          householdEnabled: p.householdEnabled ?? empty.householdEnabled,
          behaviorHistory: p.behaviorHistory ?? empty.behaviorHistory,
          accountBuckets: normalizedBuckets,
          recurringTransactions: normalizedRecurring,
          aiShareLog: (Array.isArray(p.aiShareLog) ? p.aiShareLog : []).map((e) => ({
            ...e,
            sentAt: toDateOrFallback(e.sentAt),
          })),
          bucketOrder: normalizeBucketOrder(p.bucketOrder),
          budgetBudgetedByLineId: p.budgetBudgetedByLineId ?? empty.budgetBudgetedByLineId,
          creditCardLimit:
            typeof (p as { creditCardLimit?: number }).creditCardLimit === 'number'
              ? (p as { creditCardLimit: number }).creditCardLimit
              : 5000,
          expectedMonthlyIncome:
            typeof (p as { expectedMonthlyIncome?: number }).expectedMonthlyIncome === 'number'
              ? (p as { expectedMonthlyIncome: number }).expectedMonthlyIncome
              : 0,
          invoicePaidMonths: Array.isArray((p as { invoicePaidMonths?: string[] }).invoicePaidMonths)
            ? (p as { invoicePaidMonths: string[] }).invoicePaidMonths
            : [],
          creditCards: Array.isArray((p as { creditCards?: unknown[] }).creditCards)
            ? (p as { creditCards: unknown[] }).creditCards.map(sanitizeStoredCreditCard)
            : [],
          dashboardSummary: calculateDashboardSummary(normalizedTransactions, normalizedBuckets),
        }
      },
      version: 16,
      migrate: (persistedState, version) => {
        let state = (persistedState ?? {}) as Record<string, unknown>
        if (version < 5) {
          const bo = state.bucketOrder as AssetBucketKey[] | undefined
          if (!Array.isArray(bo) || bo.length !== 3) {
            state = { ...state, bucketOrder: ['investments', 'cash', 'vehicles'] }
          }
        }
        if (version < 6) {
          const ab = (state.accountBuckets ?? {}) as Partial<AccountBucketsState>
          state = {
            ...state,
            accountBuckets: {
              cash: ab.cash ?? [],
              investments: ab.investments ?? [],
              vehicles: ab.vehicles ?? [],
              real_estate: ab.real_estate ?? [],
              other: ab.other ?? [],
            },
            bucketOrder: normalizeBucketOrder(state.bucketOrder),
          }
        }
        if (version < 8) {
          state = {
            ...state,
            budgetBudgetedByLineId:
              (state as { budgetBudgetedByLineId?: Record<string, number> }).budgetBudgetedByLineId ?? {},
          }
        }
        if (version < 9) {
          const { gamification: _g, rewardRedemptions: _r, ...rest } = state
          state = rest
        }
        if (version < 10) {
          const ensureArray = <T,>(key: string): T[] =>
            Array.isArray(state[key]) ? (state[key] as T[]) : []
          state = {
            ...state,
            transactions: ensureArray<Transaction>('transactions'),
            goals: ensureArray<Goal>('goals'),
            alerts: ensureArray<Alert>('alerts'),
            recommendations: ensureArray<CoachRecommendation>('recommendations'),
            bankConnections: ensureArray<BankConnection>('bankConnections'),
            restrictions: ensureArray<ConsumptionRestriction>('restrictions'),
            accountBuckets: normalizeAccountBuckets(state.accountBuckets),
          }
        }
        if (version < 11) {
          state = {
            ...state,
            creditCardLimit:
              typeof state.creditCardLimit === 'number' ? state.creditCardLimit : 5000,
            expectedMonthlyIncome:
              typeof state.expectedMonthlyIncome === 'number' ? state.expectedMonthlyIncome : 0,
            invoicePaidMonths: Array.isArray(state.invoicePaidMonths)
              ? state.invoicePaidMonths
              : [],
          }
        }
        if (version < 12) {
          state = {
            ...state,
            creditCards: Array.isArray(state.creditCards) ? state.creditCards : [],
          }
        }
        // v13 (formato número/CVC) foi substituído pela v14 abaixo, que também cobre os formatos antigos.
        if (version < 14) {
          // Remove número completo e CVC gravados por versões anteriores (mantém só os 4 últimos dígitos).
          state = {
            ...state,
            creditCards: Array.isArray(state.creditCards)
              ? state.creditCards.map(sanitizeStoredCreditCard)
              : [],
          }
        }
        if (version < 15) {
          // Orçamento passou a usar só categorias reais: descarta valores das linhas de demonstração removidas.
          const overrides = (state.budgetBudgetedByLineId ?? {}) as Record<string, number>
          state = {
            ...state,
            recurringTransactions: Array.isArray(state.recurringTransactions) ? state.recurringTransactions : [],
            budgetBudgetedByLineId: Object.fromEntries(
              Object.entries(overrides).filter(([id]) => BUDGET_LINE_IDS.has(id)),
            ),
          }
        }
        if (version < 16) {
          // O detector antigo marcava compras por valor fixo e sem histórico mínimo.
          // Reavalia tudo com a regra nova, que guarda a explicação de cada sinal.
          const transactions = Array.isArray(state.transactions)
            ? (state.transactions as Transaction[]).map((t) => ({ ...t, date: toDateOrFallback(t.date) }))
            : []
          state = {
            ...state,
            transactions: reassessAllImpulses(transactions),
            aiShareLog: Array.isArray(state.aiShareLog) ? state.aiShareLog : [],
          }
        }
        return state as unknown as FinanceState
      },
      partialize: (state) => ({
        transactions: state.transactions,
        goals: state.goals,
        alerts: state.alerts,
        recommendations: state.recommendations,
        bankConnections: state.bankConnections,
        restrictions: state.restrictions,
        focusModeEnabled: state.focusModeEnabled,
        purchaseDelayRuleEnabled: state.purchaseDelayRuleEnabled,
        categoryLimits: state.categoryLimits,
        householdEnabled: state.householdEnabled,
        householdName: state.householdName,
        householdMembers: state.householdMembers,
        householdInvites: state.householdInvites,
        behaviorHistory: state.behaviorHistory,
        accountBuckets: state.accountBuckets,
        bucketOrder: state.bucketOrder,
        budgetBudgetedByLineId: state.budgetBudgetedByLineId,
        creditCardLimit: state.creditCardLimit,
        creditCards: state.creditCards,
        expectedMonthlyIncome: state.expectedMonthlyIncome,
        invoicePaidMonths: state.invoicePaidMonths,
        recurringTransactions: state.recurringTransactions,
        aiShareLog: state.aiShareLog,
      }),
    }
  )
)
