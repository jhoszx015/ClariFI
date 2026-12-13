import type { CoachRecommendation, Goal, Transaction, TransactionCategory } from '@/types'
import {
  addMonths,
  inMonth,
  monthKey,
  sumByType,
  totalsByCategory,
} from '@/lib/analytics/finance-insights'

/**
 * Recomendações do Coach geradas a partir dos dados reais do usuário.
 *
 * Cada regra só dispara quando há dados suficientes e usa os números da própria conta.
 * O id é estável dentro do mês (`regra:yyyy-mm`), para que "marcar como feito" valha
 * até o mês seguinte, quando a situação é reavaliada.
 */

const CATEGORY_LABEL: Record<TransactionCategory, string> = {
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

const DISCRETIONARY: TransactionCategory[] = ['compras', 'lazer', 'alimentacao']

const PRIORITY_ORDER: Record<CoachRecommendation['priority'], number> = { high: 0, medium: 1, low: 2 }

function brl(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function monthsUntil(from: Date, to: Date) {
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth())
}

export function buildCoachRecommendations(params: {
  transactions: Transaction[]
  goals: Goal[]
  categoryLimits: Partial<Record<TransactionCategory, number>>
  referenceDate?: Date
}): CoachRecommendation[] {
  const ref = params.referenceDate ?? new Date()
  const key = monthKey(ref)
  const monthTx = params.transactions.filter((t) => inMonth(t, ref))
  const prevTx = params.transactions.filter((t) => inMonth(t, addMonths(ref, -1)))

  if (monthTx.length === 0) return []

  const income = sumByType(monthTx, 'income')
  const expenses = sumByType(monthTx, 'expense')
  const byCat = totalsByCategory(monthTx)
  const prevByCat = totalsByCategory(prevTx)
  const savings = income - expenses

  const recs: CoachRecommendation[] = []
  const add = (rule: string, rec: Omit<CoachRecommendation, 'id' | 'createdAt' | 'isActioned'>) =>
    recs.push({ ...rec, id: `${rule}:${key}`, createdAt: ref, isActioned: false })

  // 1. Gastos acima das receitas no mês.
  if (income > 0 && expenses > income) {
    add('over-income', {
      title: 'Despesas acima das receitas',
      message: `Neste mês você gastou ${brl(expenses)} e recebeu ${brl(income)} — ${brl(expenses - income)} a mais do que entrou. Revise as maiores categorias antes do próximo gasto.`,
      category: 'spending',
      priority: 'high',
    })
  }

  // 2. Categorias que passaram do limite definido em Controle.
  for (const [cat, limit] of Object.entries(params.categoryLimits) as [TransactionCategory, number][]) {
    const spent = byCat[cat] ?? 0
    if (limit > 0 && spent > limit) {
      add(`limit-${cat}`, {
        title: `Limite de ${CATEGORY_LABEL[cat]} ultrapassado`,
        message: `Você definiu ${brl(limit)} para ${CATEGORY_LABEL[cat]} e já gastou ${brl(spent)} este mês (${brl(spent - limit)} acima).`,
        category: 'spending',
        priority: 'high',
      })
    }
  }

  // 3. Categoria discricionária que cresceu bastante em relação ao mês anterior.
  const growth = DISCRETIONARY.map((cat) => ({
    cat,
    cur: byCat[cat] ?? 0,
    prev: prevByCat[cat] ?? 0,
  }))
    .filter((g) => g.prev > 0 && g.cur - g.prev >= 100 && g.cur >= g.prev * 1.3)
    .sort((a, b) => b.cur - b.prev - (a.cur - a.prev))[0]
  if (growth) {
    const pct = ((growth.cur - growth.prev) / growth.prev) * 100
    add(`growth-${growth.cat}`, {
      title: `${CATEGORY_LABEL[growth.cat]} subiu ${pct.toFixed(0)}%`,
      message: `Foram ${brl(growth.cur)} este mês contra ${brl(growth.prev)} no mês passado. Vale definir um limite para essa categoria em Controle de consumo.`,
      category: 'spending',
      priority: 'medium',
    })
  }

  // 4. Taxa de poupança baixa (renda conhecida e mês sem déficit).
  if (income > 0 && savings >= 0) {
    const rate = (savings / income) * 100
    if (rate < 10) {
      add('low-savings', {
        title: 'Sobra do mês abaixo de 10%',
        message: `Até agora sobraram ${brl(savings)} (${rate.toFixed(0)}% das receitas). Uma meta comum é guardar pelo menos 10% — cerca de ${brl(income * 0.1)} no seu caso.`,
        category: 'savings',
        priority: 'medium',
      })
    }
  }

  // 5. Metas com prazo que não fecham no ritmo atual de sobra.
  for (const goal of params.goals) {
    const remaining = goal.targetAmount - goal.currentAmount
    const deadline = new Date(goal.deadline)
    const months = monthsUntil(ref, deadline)
    if (remaining <= 0 || months <= 0 || Number.isNaN(deadline.getTime())) continue
    const neededPerMonth = remaining / months
    if (income > 0 && neededPerMonth > Math.max(0, savings)) {
      add(`goal-${goal.id}`, {
        title: `Meta "${goal.name}" fora do ritmo`,
        message: `Faltam ${brl(remaining)} em ${months} ${months === 1 ? 'mês' : 'meses'}: seriam ${brl(neededPerMonth)} por mês, mais do que a sobra atual de ${brl(Math.max(0, savings))}. Ajuste o prazo, o valor ou os gastos.`,
        category: 'goal',
        priority: 'medium',
      })
    }
  }

  // 6. Sem reserva de emergência cadastrada.
  if (income > 0 && !params.goals.some((g) => g.category === 'emergencia')) {
    add('no-emergency', {
      title: 'Crie uma reserva de emergência',
      message: 'Você ainda não tem uma meta de reserva de emergência. Uma referência comum é juntar de 3 a 6 meses de despesas essenciais.',
      category: 'goal',
      priority: 'low',
    })
  }

  // 7. Assinaturas pesando na renda.
  const subscriptions = byCat.assinaturas ?? 0
  if (income > 0 && subscriptions >= income * 0.05) {
    add('subscriptions', {
      title: 'Revise suas assinaturas',
      message: `Assinaturas somam ${brl(subscriptions)} este mês (${((subscriptions / income) * 100).toFixed(0)}% das receitas). Cancele as que você pouco usa.`,
      category: 'spending',
      priority: 'low',
    })
  }

  // 8. Várias compras sinalizadas pelo detector de impulsos.
  const flagged = monthTx.filter((t) => t.type === 'expense' && t.isImpulsive).length
  if (flagged >= 3) {
    add('impulse', {
      title: 'Várias compras com sinal de impulso',
      message: `${flagged} despesas deste mês tiveram sinais de compra por impulso comparadas ao seu histórico (valor acima do habitual, horário ou peso na renda). Se não foram planejadas, experimente esperar 24 horas antes da próxima compra não essencial. Veja o motivo de cada sinal em Transações.`,
      category: 'behavior',
      priority: 'medium',
    })
  }

  return recs.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
}
