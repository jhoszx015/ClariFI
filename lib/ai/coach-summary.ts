import { z } from 'zod'
import type { Goal, Transaction, TransactionCategory } from '@/types'

/**
 * Resumo agregado que o Coach envia à IA, com consentimento explícito.
 *
 * Contém só números agregados: totais por categoria, taxa de poupança, progresso das metas e
 * quantidade de compras sinalizadas. Não inclui descrições de transações, nomes de metas,
 * nomes de contas, nome, e-mail nem qualquer identificador da pessoa.
 *
 * O mesmo schema valida o conteúdo no servidor (`/api/coach`).
 */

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

const GOAL_LABELS: Record<Goal['category'], string> = {
  emergencia: 'Reserva de emergência',
  dividas: 'Quitar dívidas',
  veiculo: 'Veículo',
  investimento: 'Investimento',
  viagem: 'Viagem',
  imovel: 'Imóvel',
  educacao: 'Educação',
  outros: 'Outros',
}

const money = z.number().finite().min(0).max(1e9)

export const coachSummarySchema = z
  .object({
    mesReferencia: z.string().regex(/^\d{4}-\d{2}$/),
    diasDecorridosNoMes: z.number().int().min(1).max(31),
    diasNoMes: z.number().int().min(28).max(31),
    receitasMes: money,
    despesasMes: money,
    receitasMesAnterior: money,
    despesasMesAnterior: money,
    taxaPoupancaPct: z.number().finite().min(-1000).max(100).nullable(),
    despesasPorCategoria: z
      .array(
        z.object({
          categoria: z.string().max(40),
          mesAtual: money,
          mesAnterior: money,
        }),
      )
      .max(12),
    limitesPorCategoria: z
      .array(z.object({ categoria: z.string().max(40), limite: money, gastoNoMes: money }))
      .max(12),
    metas: z
      .array(
        z.object({
          tipo: z.string().max(40),
          progressoPct: z.number().finite().min(0).max(1000),
          mesesRestantes: z.number().int().min(-600).max(600),
        }),
      )
      .max(20),
    comprasComSinalDeImpulsoNoMes: z.number().int().min(0).max(10000),
    transacoesNoMes: z.number().int().min(0).max(100000),
  })
  .strict()

export type CoachSummary = z.infer<typeof coachSummarySchema>

/** Mínimo de transações no mês para a análise fazer sentido. */
export const COACH_MIN_MONTH_TRANSACTIONS = 3

function round2(v: number) {
  return Math.round(v * 100) / 100
}

function monthOf(date: Date, offset = 0) {
  return new Date(date.getFullYear(), date.getMonth() + offset, 1)
}

function inMonth(t: Transaction, month: Date) {
  const d = new Date(t.date)
  return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth()
}

export function buildCoachSummary(params: {
  transactions: Transaction[]
  goals: Goal[]
  categoryLimits: Partial<Record<TransactionCategory, number>>
  referenceDate?: Date
}): CoachSummary {
  const ref = params.referenceDate ?? new Date()
  const current = monthOf(ref)
  const previous = monthOf(ref, -1)
  const curTx = params.transactions.filter((t) => inMonth(t, current))
  const prevTx = params.transactions.filter((t) => inMonth(t, previous))

  const sum = (list: Transaction[], type: Transaction['type']) =>
    round2(list.filter((t) => t.type === type).reduce((s, t) => s + (Number.isFinite(t.amount) ? t.amount : 0), 0))

  const byCategory = (list: Transaction[]) => {
    const out = new Map<TransactionCategory, number>()
    for (const t of list) {
      if (t.type !== 'expense' || !Number.isFinite(t.amount)) continue
      out.set(t.category, (out.get(t.category) ?? 0) + t.amount)
    }
    return out
  }
  const curCat = byCategory(curTx)
  const prevCat = byCategory(prevTx)
  const categories = [...new Set([...curCat.keys(), ...prevCat.keys()])]
  const despesasPorCategoria = categories
    .map((c) => ({
      categoria: CATEGORY_LABELS[c] ?? 'Outros',
      mesAtual: round2(curCat.get(c) ?? 0),
      mesAnterior: round2(prevCat.get(c) ?? 0),
    }))
    .sort((a, b) => b.mesAtual - a.mesAtual)

  const limitesPorCategoria = (Object.entries(params.categoryLimits) as [TransactionCategory, number][])
    .filter(([, limit]) => Number.isFinite(limit) && limit > 0)
    .map(([c, limite]) => ({
      categoria: CATEGORY_LABELS[c] ?? 'Outros',
      limite: round2(limite),
      gastoNoMes: round2(curCat.get(c) ?? 0),
    }))

  const metas = params.goals.slice(0, 20).map((g) => {
    const deadline = new Date(g.deadline)
    const months = Number.isNaN(deadline.getTime())
      ? 0
      : (deadline.getFullYear() - ref.getFullYear()) * 12 + (deadline.getMonth() - ref.getMonth())
    return {
      tipo: GOAL_LABELS[g.category] ?? 'Outros',
      progressoPct: g.targetAmount > 0 ? Math.min(1000, Math.max(0, round2((g.currentAmount / g.targetAmount) * 100))) : 0,
      mesesRestantes: Math.max(-600, Math.min(600, months)),
    }
  })

  const receitasMes = sum(curTx, 'income')
  const despesasMes = sum(curTx, 'expense')
  const daysInMonth = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate()

  return {
    mesReferencia: `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`,
    diasDecorridosNoMes: Math.min(daysInMonth, Math.max(1, ref.getDate())),
    diasNoMes: daysInMonth,
    receitasMes,
    despesasMes,
    receitasMesAnterior: sum(prevTx, 'income'),
    despesasMesAnterior: sum(prevTx, 'expense'),
    taxaPoupancaPct:
      receitasMes > 0 ? Math.max(-1000, round2(((receitasMes - despesasMes) / receitasMes) * 100)) : null,
    despesasPorCategoria,
    limitesPorCategoria,
    metas,
    comprasComSinalDeImpulsoNoMes: curTx.filter((t) => t.type === 'expense' && t.isImpulsive).length,
    transacoesNoMes: curTx.length,
  }
}
