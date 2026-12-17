/**
 * Orçamento mensal por blocos (renda, fixo, variável, não mensal, metas).
 * Cada linha começa sem valor orçado: o usuário define quanto pretende gastar ou receber,
 * e o valor realizado vem sempre das transações do mês na categoria correspondente.
 * Os valores orçados ficam na store (`budgetBudgetedByLineId`).
 */

import type { Transaction, TransactionCategory } from '@/types'

export type BudgetGroupId = 'renda' | 'fixo' | 'variavel' | 'nao_mensal' | 'metas'

/** Como obter o “valor real” da linha no mês de referência. */
export type BudgetLineMetric =
  | { type: 'expense_sum'; category: TransactionCategory }
  | { type: 'income_sum'; category: TransactionCategory }
  /** Receitas de todas as categorias, exceto as listadas. */
  | { type: 'income_except'; categories: TransactionCategory[] }

export interface BudgetLineDefinition {
  id: string
  name: string
  defaultBudgeted: number
  metric: BudgetLineMetric
}

export interface BudgetGroupDefinition {
  id: BudgetGroupId
  title: string
  subtitle: string
  lines: BudgetLineDefinition[]
}

function expenseLine(id: string, name: string, category: TransactionCategory): BudgetLineDefinition {
  return { id, name, defaultBudgeted: 0, metric: { type: 'expense_sum', category } }
}

export const BUDGET_TEMPLATE: BudgetGroupDefinition[] = [
  {
    id: 'renda',
    title: 'Renda',
    subtitle: 'Entradas previstas x realizadas no mês (somadas às transações).',
    // As linhas somadas cobrem cada receita uma única vez (antes havia uma linha "consolidado"
    // que repetia o salário e dobrava o total do bloco).
    lines: [
      {
        id: 'r-salario',
        name: 'Salário / CLT',
        defaultBudgeted: 0,
        metric: { type: 'income_sum', category: 'salario' },
      },
      {
        id: 'r-extra',
        name: 'Outras entradas (freelance, bônus, rendimentos)',
        defaultBudgeted: 0,
        metric: { type: 'income_except', categories: ['salario'] },
      },
    ],
  },
  {
    id: 'fixo',
    title: 'Fixo',
    subtitle: 'Gastos recorrentes previsíveis, pelas categorias das suas transações.',
    lines: [
      expenseLine('c-moradia', 'Moradia (aluguel, condomínio, contas da casa)', 'moradia'),
      expenseLine('c-assinaturas', 'Assinaturas', 'assinaturas'),
      expenseLine('c-saude', 'Saúde', 'saude'),
      expenseLine('c-educacao', 'Educação', 'educacao'),
    ],
  },
  {
    id: 'variavel',
    title: 'Variável',
    subtitle: 'Gastos que mudam com hábitos — ligados às categorias do mês.',
    lines: [
      expenseLine('v1', 'Alimentação e supermercado', 'alimentacao'),
      expenseLine('v2', 'Transporte', 'transporte'),
      expenseLine('v3', 'Lazer', 'lazer'),
      expenseLine('v4', 'Compras diversas', 'compras'),
    ],
  },
  {
    id: 'nao_mensal',
    title: 'Não mensal',
    subtitle: 'Despesas esporádicas (IPVA, manutenção, presentes) — registre na categoria Outros.',
    lines: [expenseLine('c-outros', 'Outros gastos', 'outros')],
  },
  {
    id: 'metas',
    title: 'Metas / contribuições',
    subtitle: 'Aportes para reserva e investimentos — registre como despesa na categoria Investimentos.',
    lines: [expenseLine('c-investimentos', 'Aportes e investimentos', 'investimentos')],
  },
]

/** Ids das linhas atuais (usado para descartar valores de linhas antigas na migração). */
export const BUDGET_LINE_IDS = new Set(BUDGET_TEMPLATE.flatMap((g) => g.lines.map((l) => l.id)))

/** Linhas de despesa ligadas a uma única categoria (o "limite" de cada categoria). */
function categoryExpenseLines(): { id: string; category: TransactionCategory; defaultBudgeted: number }[] {
  return BUDGET_TEMPLATE.flatMap((g) => g.lines).flatMap((l) =>
    l.metric.type === 'expense_sum'
      ? [{ id: l.id, category: l.metric.category, defaultBudgeted: l.defaultBudgeted }]
      : [],
  )
}

/**
 * O valor orçado de cada categoria de despesa funciona como limite mensal: é o que o Coach
 * e a análise de IA comparam com o gasto do mês. Categorias sem valor orçado ficam de fora.
 */
export function budgetLimitsByCategory(
  overrides: Record<string, number>,
): Partial<Record<TransactionCategory, number>> {
  const out: Partial<Record<TransactionCategory, number>> = {}
  for (const line of categoryExpenseLines()) {
    const value = overrides[line.id] ?? line.defaultBudgeted
    if (Number.isFinite(value) && value > 0) out[line.category] = value
  }
  return out
}

/**
 * Migração da antiga tela "Controle de consumo": cada limite por categoria vira o valor orçado
 * da linha correspondente, mas só quando essa linha ainda não tem valor (o Orçamento prevalece).
 */
export function mergeCategoryLimitsIntoBudget(
  limits: Partial<Record<TransactionCategory, number>>,
  overrides: Record<string, number>,
): Record<string, number> {
  const next = { ...overrides }
  for (const line of categoryExpenseLines()) {
    const limit = limits[line.category]
    if (typeof limit !== 'number' || !Number.isFinite(limit) || limit <= 0) continue
    if ((next[line.id] ?? 0) > 0) continue
    next[line.id] = limit
  }
  return next
}

/** @deprecated usar BUDGET_TEMPLATE */
export type BudgetLineItem = {
  id: string
  name: string
  budgeted: number
  spent: number
}

/** @deprecated usar BUDGET_TEMPLATE */
export type BudgetGroupData = {
  id: BudgetGroupId
  title: string
  subtitle: string
  items: BudgetLineItem[]
}

function monthBounds(ref: Date) {
  const y = ref.getFullYear()
  const m = ref.getMonth()
  const start = new Date(y, m, 1, 0, 0, 0, 0)
  const end = new Date(y, m + 1, 0, 23, 59, 59, 999)
  return { start, end }
}

function inMonth(d: Date, ref: Date) {
  const { start, end } = monthBounds(ref)
  return d >= start && d <= end
}

export function metricActual(metric: BudgetLineMetric, transactions: Transaction[], ref: Date): number {
  const tx = transactions.filter((t) => inMonth(new Date(t.date), ref))
  switch (metric.type) {
    case 'income_except':
      return tx
        .filter((t) => t.type === 'income' && !metric.categories.includes(t.category))
        .reduce((s, t) => s + t.amount, 0)
    case 'income_sum':
      return tx.filter((t) => t.type === 'income' && t.category === metric.category).reduce((s, t) => s + t.amount, 0)
    case 'expense_sum':
      return tx.filter((t) => t.type === 'expense' && t.category === metric.category).reduce((s, t) => s + t.amount, 0)
    default:
      return 0
  }
}

export type BudgetProgressLine = {
  id: string
  name: string
  budgeted: number
  actual: number
  /** Fração do orçado já gasta (1 = no limite). */
  share: number
}

/**
 * Despesas com valor orçado no mês e quanto já foi gasto de cada uma, da mais apertada
 * para a mais folgada. Linhas sem valor orçado ficam de fora (nada é estimado).
 */
export function budgetProgress(
  overrides: Record<string, number>,
  transactions: Transaction[],
  ref: Date,
): BudgetProgressLine[] {
  return BUDGET_TEMPLATE.flatMap((g) => g.lines)
    .flatMap((line) => {
      if (line.metric.type !== 'expense_sum') return []
      const budgeted = overrides[line.id] ?? line.defaultBudgeted
      if (!Number.isFinite(budgeted) || budgeted <= 0) return []
      const actual = metricActual(line.metric, transactions, ref)
      return [{ id: line.id, name: line.name, budgeted, actual, share: actual / budgeted }]
    })
    .sort((a, b) => b.share - a.share)
}

export function aggregateGroupLines(
  lines: { budgeted: number; actual: number }[],
): { budgeted: number; actual: number; remaining: number } {
  const budgeted = lines.reduce((s, i) => s + i.budgeted, 0)
  const actual = lines.reduce((s, i) => s + i.actual, 0)
  return {
    budgeted,
    actual,
    remaining: budgeted - actual,
  }
}

export type BudgetInsightTone = 'good' | 'warn' | 'bad' | 'neutral'

export function buildBudgetInsights(
  groups: BudgetGroupDefinition[],
  resolvedLines: Map<string, { budgeted: number; actual: number; name: string; groupId: BudgetGroupId }>,
): { text: string; tone: BudgetInsightTone }[] {
  const out: { text: string; tone: BudgetInsightTone }[] = []
  for (const g of groups) {
    if (g.id === 'renda') continue
    const rows = g.lines
      .map((l) => resolvedLines.get(l.id))
      .filter(Boolean) as { budgeted: number; actual: number; name: string }[]
    for (const row of rows) {
      if (row.budgeted <= 0) continue
      const pct = (row.actual / row.budgeted) * 100
      if (pct >= 100) {
        out.push({
          text: `${row.name} passou do orçado em ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(row.actual - row.budgeted)}.`,
          tone: 'bad',
        })
      } else if (pct >= 80) {
        out.push({
          text: `Você já usou ${pct.toFixed(0)}% do orçamento de ${row.name.toLowerCase()}.`,
          tone: 'warn',
        })
      }
    }
    const agg = aggregateGroupLines(rows.map((r) => ({ budgeted: r.budgeted, actual: r.actual })))
    if (agg.budgeted > 0) {
      const gpct = (agg.actual / agg.budgeted) * 100
      if (gpct >= 95 && gpct < 100) {
        out.push({
          text: `O grupo “${g.title}” está próximo do teto (${gpct.toFixed(0)}% usado).`,
          tone: 'warn',
        })
      }
      if (gpct <= 75 && gpct > 0 && g.id === 'variavel') {
        out.push({
          text: `Categoria “${g.title}” está dentro do esperado neste mês.`,
          tone: 'good',
        })
        break
      }
    }
    if (out.length >= 6) break
  }
  return out.slice(0, 5)
}
