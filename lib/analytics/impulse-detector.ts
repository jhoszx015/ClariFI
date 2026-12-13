import type { ImpulseFactor, Transaction, TransactionCategory } from '@/types'

/**
 * Detector de possíveis compras por impulso.
 *
 * É uma hipótese baseada no histórico da própria pessoa, não um diagnóstico: só avalia quando há
 * histórico suficiente, compara cada compra com o que ela costuma gastar e guarda a explicação de
 * cada fator que somou pontos.
 */

/** Despesas registradas (além da avaliada) necessárias para o detector opinar. */
export const IMPULSE_MIN_EXPENSE_HISTORY = 10
/** Compras na mesma categoria necessárias para comparar com a média da categoria. */
export const IMPULSE_MIN_CATEGORY_HISTORY = 3
/** Pontuação a partir da qual a compra é sinalizada como possível impulso. */
export const IMPULSE_THRESHOLD = 40

const IMPULSE_PRONE_CATEGORIES: TransactionCategory[] = ['compras', 'lazer', 'alimentacao']

const CATEGORY_NAMES: Record<TransactionCategory, string> = {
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

export type ImpulseAssessment =
  | { status: 'insufficient_history'; isImpulsive: false; score: 0; factors: []; historyCount: number }
  | { status: 'evaluated'; isImpulsive: boolean; score: number; factors: ImpulseFactor[]; historyCount: number }

function brl(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

function sameMonth(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()
}

/**
 * Avalia uma despesa comparando-a com as demais transações da pessoa (`transactions` pode incluir
 * a própria transação; ela é ignorada pelo id).
 */
export function assessImpulse(transaction: Transaction, transactions: Transaction[]): ImpulseAssessment {
  const amount = Number.isFinite(transaction.amount) ? transaction.amount : 0
  const history = transactions.filter(
    (t) => t.id !== transaction.id && t.type === 'expense' && Number.isFinite(t.amount) && t.amount > 0,
  )

  if (transaction.type !== 'expense' || amount <= 0 || history.length < IMPULSE_MIN_EXPENSE_HISTORY) {
    return { status: 'insufficient_history', isImpulsive: false, score: 0, factors: [], historyCount: history.length }
  }

  const factors: ImpulseFactor[] = []
  const categoryName = CATEGORY_NAMES[transaction.category] ?? 'esta categoria'

  // 1. Bem acima da média da própria pessoa nesta categoria.
  const sameCategory = history.filter((t) => t.category === transaction.category)
  if (sameCategory.length >= IMPULSE_MIN_CATEGORY_HISTORY) {
    const avg = sameCategory.reduce((s, t) => s + t.amount, 0) / sameCategory.length
    if (avg > 0 && amount > avg * 2) {
      factors.push({
        id: 'above_category_average',
        points: 30,
        label: `Valor ${((amount / avg) * 100 - 100).toFixed(0)}% acima da sua média em ${categoryName} (${brl(avg)} em ${sameCategory.length} compras).`,
      })
    }
  }

  // 2. Muito acima da despesa típica (mediana) — relativo ao padrão da pessoa, não a um valor fixo.
  const typical = median(history.map((t) => t.amount))
  if (typical > 0 && amount > typical * 3) {
    factors.push({
      id: 'above_typical_expense',
      points: 20,
      label: `Cerca de ${(amount / typical).toFixed(1).replace('.', ',')}× a sua despesa típica (mediana de ${brl(typical)}).`,
    })
  }

  // 3. Categoria em que compras por impulso são comuns (sozinho não basta para sinalizar).
  if (IMPULSE_PRONE_CATEGORIES.includes(transaction.category)) {
    factors.push({
      id: 'impulse_prone_category',
      points: 10,
      label: `${categoryName} é uma categoria em que compras não planejadas são comuns.`,
    })
  }

  // 4. Horário atípico — só quando a transação tem hora registrada (não meia-noite nem o meio-dia padrão do formulário).
  const date = new Date(transaction.date)
  const hasTime =
    !Number.isNaN(date.getTime()) &&
    !(date.getHours() === 0 && date.getMinutes() === 0) &&
    !(date.getHours() === 12 && date.getMinutes() === 0 && date.getSeconds() === 0)
  const hour = date.getHours()
  if (hasTime && (hour >= 22 || hour < 6)) {
    factors.push({
      id: 'late_night',
      points: 20,
      label: `Registrada às ${String(hour).padStart(2, '0')}h, um horário em que decisões costumam ser menos planejadas.`,
    })
  }

  // 5. Peso relevante sobre as receitas registradas no mesmo mês.
  const monthIncome = transactions
    .filter((t) => t.type === 'income' && !Number.isNaN(new Date(t.date).getTime()) && sameMonth(new Date(t.date), date))
    .reduce((s, t) => s + t.amount, 0)
  if (monthIncome > 0 && amount > monthIncome * 0.15) {
    factors.push({
      id: 'income_share',
      points: 25,
      label: `Representa ${((amount / monthIncome) * 100).toFixed(0)}% das receitas registradas no mês.`,
    })
  }

  const score = Math.min(100, factors.reduce((s, f) => s + f.points, 0))
  return {
    status: 'evaluated',
    isImpulsive: score >= IMPULSE_THRESHOLD,
    score,
    factors,
    historyCount: history.length,
  }
}

/** Campos de impulso a gravar na transação (limpa sinais antigos quando não há mais motivo). */
export function impulseFields(
  assessment: ImpulseAssessment,
): Pick<Transaction, 'isImpulsive' | 'impulsiveScore' | 'impulseFactors'> {
  if (!assessment.isImpulsive) {
    return { isImpulsive: undefined, impulsiveScore: undefined, impulseFactors: undefined }
  }
  return { isImpulsive: true, impulsiveScore: assessment.score, impulseFactors: assessment.factors }
}

/** Reavalia todas as despesas (usado na migração dos sinais gerados pela versão anterior do detector). */
export function reassessAllImpulses(transactions: Transaction[]): Transaction[] {
  return transactions.map((t) => {
    if (t.type !== 'expense') {
      if (t.isImpulsive || t.impulsiveScore !== undefined || t.impulseFactors) {
        return { ...t, ...impulseFields({ status: 'insufficient_history', isImpulsive: false, score: 0, factors: [], historyCount: 0 }) }
      }
      return t
    }
    return { ...t, ...impulseFields(assessImpulse(t, transactions)) }
  })
}
