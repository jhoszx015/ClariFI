/**
 * Jornada: simulação educativa. Tudo aqui é fictício e fica separado dos dados reais
 * do usuário (transações, painel, recomendações e Assistente nunca leem estes valores).
 */

export type CardKind = 'tentacao' | 'imprevisto' | 'oportunidade' | 'compromisso' | 'mercado'

export type Effect =
  /** Entra (+) ou sai (−) dinheiro da conta. */
  | { kind: 'cash'; amount: number }
  /** Gasto que vai para o rotativo do cartão (a dívida cresce com juros). */
  | { kind: 'card'; amount: number }
  /** Compra parcelada: a dívida inteira entra no patrimônio na hora; paga-se mês a mês. */
  | { kind: 'installments'; label: string; amount: number; count: number }
  /** Custo fixo novo (+) ou cortado (−), a partir do próximo mês. */
  | { kind: 'fixed'; label: string; amount: number }
  /** Mudança no salário, a partir do próximo mês. */
  | { kind: 'income'; amount: number }
  /** Carta que volta daqui a alguns meses (consequência de uma escolha). */
  | { kind: 'schedule'; cardId: string; inMonths: number }
  /** Oscilação imediata dos investimentos (ex.: −0,08). */
  | { kind: 'investShock'; pct: number }
  /** Ajuste no rendimento dos investimentos do mês seguinte (recuperação depois da queda). */
  | { kind: 'marketBoost'; pct: number }
  /** Resgata todos os investimentos para a reserva (vende na baixa). */
  | { kind: 'redeemAll' }
  /** Dinheiro entregue a uma promessa de retorno garantido. */
  | { kind: 'scam'; amount: number }
  /** A promessa some com o dinheiro. */
  | { kind: 'scamLost' }
  /** Marca uma tentação recusada (conta para conquistas e relatório). */
  | { kind: 'declined' }
  /** Recusou a promessa de retorno garantido. */
  | { kind: 'avoidedScam' }

export type CardOption = {
  id: string
  label: string
  effects: Effect[]
  /** Uma linha de "por que isso importa", mostrada depois da escolha. */
  lesson: string
}

export type JourneyCard = {
  id: string
  kind: CardKind
  title: string
  text: string
  options: CardOption[]
  /** Só aparece uma vez por jornada. */
  once?: boolean
  /** Só entra no baralho por consequência de outra carta. */
  scheduledOnly?: boolean
  /** Condição para a carta poder ser tirada neste mês. */
  when?: (s: JourneyState) => boolean
}

export type FixedCost = { label: string; amount: number }
export type Installment = { label: string; amount: number; remaining: number }
export type MonthLine = {
  label: string
  amount: number
  /** Valor que se repete todo mês (salário, custo fixo). */
  perMonth?: boolean
  /** Dinheiro que só mudou de lugar (não altera o patrimônio). */
  transfer?: boolean
}
export type MonthSnapshot = { month: number; netWorth: number }

export type JourneyPhase = 'card' | 'card-result' | 'allocate' | 'summary' | 'ended'
export type JourneyOutcome = 'goal' | 'deadline' | 'sufoco'

export type JourneyTotals = {
  income: number
  fixed: number
  extra: number
  spent: number
  impulse: number
  committed: number
  yields: number
  market: number
  interest: number
  fees: number
  lost: number
  reserveCovered: number
}

export type JourneyState = {
  version: 1
  seed: number
  goal: number
  goalLabel: string
  months: number
  month: number
  phase: JourneyPhase
  cash: number
  reserve: number
  invested: number
  cardDebt: number
  scam: number
  installments: Installment[]
  income: number
  fixedCosts: FixedCost[]
  deck: string[]
  scheduled: { cardId: string; month: number }[]
  boosts: Record<number, number>
  hand: string[]
  handIndex: number
  lastChoice: { cardId: string; optionId: string; lines: MonthLine[] } | null
  /** Abertura do mês (salário, custos, parcelas). */
  openingLines: MonthLine[]
  /** Escolhas e fechamento do mês corrente. */
  monthLines: MonthLine[]
  history: MonthSnapshot[]
  redStreak: number
  redMonths: number
  declined: number
  avoidedScam: boolean
  hadCardDebt: boolean
  totals: JourneyTotals
  achievements: string[]
  outcome: JourneyOutcome | null
}

export type Allocation = { reserve: number; invest: number; debt: number }
