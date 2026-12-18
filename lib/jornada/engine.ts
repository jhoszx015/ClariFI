import { CHARACTER, JOURNEY_CARDS, RATES, getCard } from './cards'
import type {
  Allocation,
  Effect,
  JourneyCard,
  JourneyOutcome,
  JourneyState,
  JourneyTotals,
  MonthLine,
} from './types'

/**
 * Motor da Jornada: funções puras. Dado o mesmo sorteio (seed) e as mesmas escolhas,
 * o resultado é sempre o mesmo — dá para repetir uma partida e testar que o dinheiro
 * sempre fecha a conta.
 *
 * Cada mês: o salário entra e os custos saem; duas cartas pedem uma decisão; a pessoa
 * divide a sobra entre reserva, investimentos e o cartão; no fechamento entram juros e
 * rendimentos. O objetivo é o patrimônio líquido chegar ao valor escolhido dentro do prazo.
 */

export const HAND_SIZE = 2
export const GOAL_MIN = 2000
export const GOAL_MAX = 15000
export const GOAL_STEP = 500
/** Três meses seguidos no cheque especial encerram a jornada. */
export const RED_STREAK_LIMIT = 3

const cents = (v: number) => Math.round(v * 100) / 100
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export function clampGoal(goal: number): number {
  if (!Number.isFinite(goal)) return 10000
  return clamp(Math.round(goal / GOAL_STEP) * GOAL_STEP, GOAL_MIN, GOAL_MAX)
}

/**
 * O prazo acompanha o tamanho do objetivo, para a dificuldade ficar parecida: em
 * simulações, quem acerta quase sempre chega com folga, quem acerta a maioria chega em
 * cerca de 8 de cada 10 partidas, e quem escolhe por impulso não chega (ver os testes).
 */
export function monthsForGoal(goal: number): number {
  return clamp(Math.round(clampGoal(goal) / 1300 + 4.5), 5, 18)
}

// —— Sorteio previsível

function hashString(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(a: number) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Número entre 0 e 1, sempre o mesmo para a mesma combinação. */
export function rand(seed: number, tag: string, n = 0): number {
  return mulberry32(hashString(`${seed}:${tag}:${n}`))()
}

function shuffle<T>(items: T[], seed: number, tag: string): T[] {
  const next = mulberry32(hashString(`${seed}:${tag}`))
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// —— Leituras

export function fixedTotal(s: Pick<JourneyState, 'fixedCosts'>): number {
  return cents(s.fixedCosts.reduce((sum, c) => sum + c.amount, 0))
}

export function installmentsOwed(s: Pick<JourneyState, 'installments'>): number {
  return cents(s.installments.reduce((sum, i) => sum + i.amount * i.remaining, 0))
}

export function installmentsPerMonth(s: Pick<JourneyState, 'installments'>): number {
  return cents(s.installments.reduce((sum, i) => sum + i.amount, 0))
}

/** Patrimônio líquido: o que tem menos o que deve (parcelas futuras incluídas). */
export function netWorth(s: JourneyState): number {
  return cents(s.cash + s.reserve + s.invested + s.scam - s.cardDebt - installmentsOwed(s))
}

/** Sobra prevista de um mês sem cartas: salário menos custos fixos e parcelas. */
export function monthlySurplus(s: JourneyState): number {
  return cents(s.income - fixedTotal(s) - installmentsPerMonth(s))
}

export function goalProgress(s: JourneyState): number {
  return clamp(netWorth(s) / s.goal, 0, 1)
}

/** Rendimento dos investimentos no mês (fictício): média, oscilação e ajustes de cartas. */
export function marketReturn(s: Pick<JourneyState, 'seed' | 'month' | 'boosts'>): number {
  const swing = (rand(s.seed, 'market', s.month) - 0.5) * RATES.investSpread
  return RATES.investMean + swing + (s.boosts[s.month] ?? 0)
}

export function currentCard(s: JourneyState): JourneyCard | null {
  const id = s.hand[s.handIndex]
  return id ? getCard(id) : null
}

// —— Criação e meses

const ZERO_TOTALS: JourneyTotals = {
  income: 0,
  fixed: 0,
  extra: 0,
  spent: 0,
  impulse: 0,
  committed: 0,
  yields: 0,
  market: 0,
  interest: 0,
  fees: 0,
  lost: 0,
  reserveCovered: 0,
}

export function createJourney({
  goal,
  goalLabel,
  seed,
}: {
  goal: number
  goalLabel?: string
  seed: number
}): JourneyState {
  const g = clampGoal(goal)
  const deck = shuffle(
    JOURNEY_CARDS.filter((c) => !c.scheduledOnly).map((c) => c.id),
    seed,
    'deck',
  )
  const start: JourneyState = {
    version: 1,
    seed,
    goal: g,
    goalLabel: (goalLabel ?? '').trim().slice(0, 60),
    months: monthsForGoal(g),
    month: 0,
    phase: 'card',
    cash: CHARACTER.cash,
    reserve: 0,
    invested: 0,
    cardDebt: CHARACTER.cardDebt,
    scam: 0,
    installments: [],
    income: CHARACTER.income,
    fixedCosts: CHARACTER.fixedCosts.map((c) => ({ ...c })),
    deck,
    scheduled: [],
    boosts: {},
    hand: [],
    handIndex: 0,
    lastChoice: null,
    openingLines: [],
    monthLines: [],
    history: [],
    redStreak: 0,
    redMonths: 0,
    declined: 0,
    avoidedScam: false,
    hadCardDebt: CHARACTER.cardDebt > 0,
    totals: { ...ZERO_TOTALS },
    achievements: [],
    outcome: null,
  }
  return openMonth({ ...start, history: [{ month: 0, netWorth: netWorth(start) }], month: 1 })
}

function eligible(card: JourneyCard, s: JourneyState): boolean {
  return card.when ? card.when(s) : true
}

function drawHand(s: JourneyState): Pick<JourneyState, 'hand' | 'deck' | 'scheduled'> {
  const due = s.scheduled
    .map((x, i) => ({ ...x, i }))
    .filter((x) => x.month <= s.month)
    .sort((a, b) => a.month - b.month || a.i - b.i)
    .slice(0, HAND_SIZE)
  const taken = new Set(due.map((x) => x.i))
  const hand = due.map((x) => x.cardId)
  const scheduled = s.scheduled.filter((_, i) => !taken.has(i))
  let deck = [...s.deck]
  let refills = 0

  while (hand.length < HAND_SIZE) {
    const idx = deck.findIndex((id) => !hand.includes(id) && eligible(getCard(id), s))
    if (idx >= 0) {
      hand.push(deck[idx])
      deck = [...deck.slice(0, idx), ...deck.slice(idx + 1)]
      continue
    }
    // Baralho sem cartas possíveis: volta com as cartas que podem se repetir.
    if (refills++ > 2) break
    const repeatable = JOURNEY_CARDS.filter((c) => !c.once && !c.scheduledOnly).map((c) => c.id)
    deck = [...deck, ...shuffle(repeatable, s.seed, `refill:${s.month}:${refills}`)]
  }
  return { hand, deck, scheduled }
}

function openMonth(s: JourneyState): JourneyState {
  const totals = { ...s.totals }
  const lines: MonthLine[] = []
  let cash = s.cash

  cash += s.income
  totals.income = cents(totals.income + s.income)
  lines.push({ label: 'Salário', amount: s.income })

  const fixed = fixedTotal(s)
  cash -= fixed
  totals.fixed = cents(totals.fixed + fixed)
  lines.push({ label: 'Custos fixos', amount: -fixed })

  const parcels = installmentsPerMonth(s)
  if (parcels > 0) {
    cash -= parcels
    lines.push({ label: 'Parcelas', amount: -parcels, transfer: true })
  }
  const installments = s.installments
    .map((i) => ({ ...i, remaining: i.remaining - 1 }))
    .filter((i) => i.remaining > 0)

  const opened: JourneyState = {
    ...s,
    cash: cents(cash),
    installments,
    totals,
    openingLines: lines,
    monthLines: [],
    lastChoice: null,
    handIndex: 0,
  }
  const drawn = drawHand(opened)
  return { ...opened, ...drawn, phase: drawn.hand.length > 0 ? 'card' : 'allocate' }
}

// —— Escolhas

function applyEffect(s: JourneyState, effect: Effect, card: JourneyCard, lines: MonthLine[]): JourneyState {
  const totals = { ...s.totals }
  switch (effect.kind) {
    case 'cash': {
      if (effect.amount >= 0) {
        totals.extra = cents(totals.extra + effect.amount)
        lines.push({ label: 'Entrou na conta', amount: effect.amount })
      } else {
        totals.spent = cents(totals.spent - effect.amount)
        if (card.kind === 'tentacao') totals.impulse = cents(totals.impulse - effect.amount)
        lines.push({ label: 'Saiu da conta', amount: effect.amount })
      }
      return { ...s, totals, cash: cents(s.cash + effect.amount) }
    }
    case 'card': {
      totals.spent = cents(totals.spent + effect.amount)
      lines.push({ label: 'Foi para o rotativo do cartão', amount: -effect.amount })
      return { ...s, totals, cardDebt: cents(s.cardDebt + effect.amount), hadCardDebt: true }
    }
    case 'installments': {
      const total = cents(effect.amount * effect.count)
      totals.spent = cents(totals.spent + total)
      totals.committed = cents(totals.committed + total)
      if (card.kind === 'tentacao') totals.impulse = cents(totals.impulse + total)
      lines.push({ label: `${effect.label} em ${effect.count}x de ${brl(effect.amount)}`, amount: -total })
      return {
        ...s,
        totals,
        installments: [...s.installments, { label: effect.label, amount: effect.amount, remaining: effect.count }],
      }
    }
    case 'fixed': {
      const exists = s.fixedCosts.some((c) => c.label === effect.label)
      const fixedCosts = (
        exists
          ? s.fixedCosts.map((c) => (c.label === effect.label ? { ...c, amount: cents(c.amount + effect.amount) } : c))
          : [...s.fixedCosts, { label: effect.label, amount: effect.amount }]
      ).filter((c) => c.amount > 0)
      lines.push({
        label: effect.amount > 0 ? `Custo fixo: ${effect.label}` : `Corte em ${effect.label.toLowerCase()}`,
        amount: -effect.amount,
        perMonth: true,
      })
      return { ...s, fixedCosts }
    }
    case 'income': {
      lines.push({ label: 'Salário', amount: effect.amount, perMonth: true })
      return { ...s, income: cents(s.income + effect.amount) }
    }
    case 'schedule':
      return { ...s, scheduled: [...s.scheduled, { cardId: effect.cardId, month: s.month + effect.inMonths }] }
    case 'investShock': {
      const delta = cents(s.invested * effect.pct)
      if (delta === 0) return s
      totals.market = cents(totals.market + delta)
      lines.push({ label: 'Investimentos', amount: delta })
      return { ...s, totals, invested: cents(s.invested + delta) }
    }
    case 'marketBoost': {
      const m = s.month + 1
      return { ...s, boosts: { ...s.boosts, [m]: (s.boosts[m] ?? 0) + effect.pct } }
    }
    case 'redeemAll': {
      if (s.invested <= 0) return s
      lines.push({ label: 'Investimentos resgatados para a reserva', amount: s.invested, transfer: true })
      return { ...s, reserve: cents(s.reserve + s.invested), invested: 0 }
    }
    case 'scam': {
      lines.push({ label: 'Aplicado na "oportunidade"', amount: -effect.amount, transfer: true })
      return { ...s, cash: cents(s.cash - effect.amount), scam: cents(s.scam + effect.amount) }
    }
    case 'scamLost': {
      if (s.scam <= 0) return s
      totals.lost = cents(totals.lost + s.scam)
      lines.push({ label: 'Perdido no golpe', amount: -s.scam })
      return { ...s, totals, scam: 0 }
    }
    case 'declined':
      return { ...s, declined: s.declined + 1 }
    case 'avoidedScam':
      return { ...s, avoidedScam: true }
  }
}

export function chooseOption(s: JourneyState, optionId: string): JourneyState {
  if (s.phase !== 'card') return s
  const card = currentCard(s)
  const option = card?.options.find((o) => o.id === optionId)
  if (!card || !option) return s
  const lines: MonthLine[] = []
  let next = s
  for (const effect of option.effects) next = applyEffect(next, effect, card, lines)
  // No resumo do mês, o dinheiro que entrou ou saiu por causa da carta vira uma linha só.
  const moved = lines.filter((l) => !l.perMonth && !l.transfer)
  const summary: MonthLine[] = [
    ...(moved.length ? [{ label: card.title, amount: cents(moved.reduce((sum, l) => sum + l.amount, 0)) }] : []),
    ...lines.filter((l) => l.perMonth || l.transfer),
  ]
  const done: JourneyState = {
    ...next,
    monthLines: [...s.monthLines, ...summary],
    lastChoice: { cardId: card.id, optionId: option.id, lines },
    phase: 'card-result',
  }
  return { ...done, achievements: unlockAchievements(done) }
}

export function continueAfterCard(s: JourneyState): JourneyState {
  if (s.phase !== 'card-result') return s
  const handIndex = s.handIndex + 1
  return { ...s, handIndex, lastChoice: null, phase: handIndex < s.hand.length ? 'card' : 'allocate' }
}

/** Sobra que pode ser distribuída no fim do mês. */
export function availableToAllocate(s: JourneyState): number {
  return Math.max(0, cents(s.cash))
}

/** Divide a sobra e fecha o mês. Valores fora do possível são ajustados. */
export function allocate(s: JourneyState, alloc: Allocation): JourneyState {
  if (s.phase !== 'allocate') return s
  const available = availableToAllocate(s)
  const debt = cents(clamp(alloc.debt || 0, 0, Math.min(s.cardDebt, available)))
  const reserve = cents(clamp(alloc.reserve || 0, 0, available - debt))
  const invest = cents(clamp(alloc.invest || 0, 0, available - debt - reserve))
  const lines: MonthLine[] = []
  if (debt > 0) lines.push({ label: 'Pagamento do cartão', amount: -debt, transfer: true })
  if (reserve > 0) lines.push({ label: 'Para a reserva', amount: reserve, transfer: true })
  if (invest > 0) lines.push({ label: 'Para os investimentos', amount: invest, transfer: true })
  const cardDebt = cents(s.cardDebt - debt)
  return closeMonth(
    {
      ...s,
      cash: cents(s.cash - debt - reserve - invest),
      cardDebt: cardDebt < 0.01 ? 0 : cardDebt,
      reserve: cents(s.reserve + reserve),
      invested: cents(s.invested + invest),
    },
    lines,
  )
}

function closeMonth(s: JourneyState, lines: MonthLine[]): JourneyState {
  const totals = { ...s.totals }
  let { cash, reserve, invested, cardDebt } = s

  // 1. Faltou dinheiro: primeiro a reserva, depois um resgate às pressas, depois o cheque especial.
  if (cash < 0 && reserve > 0) {
    const use = cents(Math.min(reserve, -cash))
    reserve = cents(reserve - use)
    cash = cents(cash + use)
    totals.reserveCovered = cents(totals.reserveCovered + use)
    lines.push({ label: 'A reserva cobriu o que faltou', amount: use, transfer: true })
  }
  if (cash < 0 && invested > 0) {
    const gross = cents(Math.min(invested, -cash / (1 - RATES.earlyRedeemFee)))
    const fee = cents(gross * RATES.earlyRedeemFee)
    invested = cents(invested - gross)
    cash = cents(cash + gross - fee)
    totals.fees = cents(totals.fees + fee)
    lines.push({ label: 'Resgate às pressas dos investimentos', amount: gross, transfer: true })
    lines.push({ label: 'Custo do resgate antecipado', amount: -fee })
  }

  // 2. Juros.
  if (cash < 0) {
    const interest = cents(-cash * RATES.overdraft)
    cash = cents(cash - interest)
    totals.interest = cents(totals.interest + interest)
    lines.push({ label: 'Juros do cheque especial', amount: -interest })
  }
  if (cardDebt > 0) {
    const interest = cents(cardDebt * RATES.card)
    cardDebt = cents(cardDebt + interest)
    totals.interest = cents(totals.interest + interest)
    lines.push({ label: 'Juros do rotativo do cartão', amount: -interest })
  }

  // 3. Rendimentos.
  if (reserve > 0) {
    const y = cents(reserve * RATES.reserve)
    reserve = cents(reserve + y)
    totals.yields = cents(totals.yields + y)
    if (y > 0) lines.push({ label: 'Rendimento da reserva', amount: y })
  }
  if (invested > 0) {
    const r = marketReturn(s)
    const p = cents(invested * r)
    invested = cents(invested + p)
    totals.market = cents(totals.market + p)
    lines.push({ label: `Investimentos (${formatPct(r)})`, amount: p })
  }

  const red = cash < 0
  const closed: JourneyState = {
    ...s,
    cash,
    reserve,
    invested,
    cardDebt,
    totals,
    monthLines: [...s.monthLines, ...lines],
    redStreak: red ? s.redStreak + 1 : 0,
    redMonths: s.redMonths + (red ? 1 : 0),
    phase: 'summary',
  }
  const nw = netWorth(closed)
  const outcome: JourneyOutcome | null =
    nw >= closed.goal
      ? 'goal'
      : closed.redStreak >= RED_STREAK_LIMIT
        ? 'sufoco'
        : closed.month >= closed.months
          ? 'deadline'
          : null
  const withOutcome: JourneyState = {
    ...closed,
    outcome,
    history: [...s.history, { month: s.month, netWorth: nw }],
  }
  return { ...withOutcome, achievements: unlockAchievements(withOutcome) }
}

/** Depois do resumo: abre o próximo mês ou encerra a jornada. */
export function nextMonth(s: JourneyState): JourneyState {
  if (s.phase !== 'summary') return s
  if (s.outcome) return { ...s, phase: 'ended' }
  return openMonth({ ...s, month: s.month + 1 })
}

// —— Conquistas e relatório

export type Achievement = { id: string; title: string; description: string; test: (s: JourneyState) => boolean }

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'livre-do-rotativo',
    title: 'Livre do rotativo',
    description: 'Quitou a dívida do cartão.',
    test: (s) => s.hadCardDebt && s.cardDebt === 0,
  },
  {
    id: 'colchao',
    title: 'Colchão de três meses',
    description: 'Reserva igual a três meses de custos fixos.',
    test: (s) => s.reserve >= 3 * fixedTotal(s),
  },
  {
    id: 'cabeca-fria',
    title: 'Cabeça fria',
    description: 'Recusou quatro tentações.',
    test: (s) => s.declined >= 4,
  },
  {
    id: 'faro',
    title: 'Faro para golpe',
    description: 'Ignorou a promessa de retorno garantido.',
    test: (s) => s.avoidedScam,
  },
  {
    id: 'sem-vermelho',
    title: 'Sempre no azul',
    description: 'Terminou sem nenhum mês no cheque especial.',
    test: (s) => s.outcome !== null && s.redMonths === 0,
  },
  {
    id: 'antes-do-prazo',
    title: 'Antes do prazo',
    description: 'Chegou ao objetivo antes do último mês.',
    test: (s) => s.outcome === 'goal' && s.month < s.months,
  },
]

function unlockAchievements(s: JourneyState): string[] {
  const fresh = ACHIEVEMENTS.filter((a) => !s.achievements.includes(a.id) && a.test(s)).map((a) => a.id)
  return fresh.length ? [...s.achievements, ...fresh] : s.achievements
}

export function journeyReport(s: JourneyState): { good: string[]; slips: string[] } {
  const t = s.totals
  const good: string[] = []
  const slips: string[] = []
  const earned = cents(t.yields + t.market)

  if (s.hadCardDebt && s.cardDebt === 0) good.push('Quitou o rotativo do cartão.')
  if (t.interest === 0) good.push('Não pagou nenhum real de juros.')
  if (t.reserveCovered > 0) good.push(`A reserva cobriu ${brl(t.reserveCovered)} sem juros.`)
  if (s.declined >= 3) good.push(`Recusou ${s.declined} tentações.`)
  if (earned > 0) good.push(`Reserva e investimentos renderam ${brl(earned)}.`)
  if (s.avoidedScam) good.push('Desconfiou do retorno garantido.')

  if (t.interest > 0) slips.push(`Juros do cartão e do cheque especial: ${brl(t.interest)}.`)
  if (t.lost > 0) slips.push(`Perdeu ${brl(t.lost)} numa promessa de retorno garantido.`)
  if (t.impulse >= 1000) slips.push(`Compras por impulso somaram ${brl(t.impulse)}.`)
  if (t.committed > 0) slips.push(`Assumiu ${brl(t.committed)} em parcelas.`)
  if (t.fees > 0) slips.push(`Resgates às pressas custaram ${brl(t.fees)}.`)
  if (s.redMonths > 0) slips.push(`${s.redMonths} ${s.redMonths === 1 ? 'mês' : 'meses'} no cheque especial.`)

  return { good: good.slice(0, 3), slips: slips.slice(0, 3) }
}

// —— Formatação

const BRL = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

/** Reais sem centavos: a simulação trabalha com ordens de grandeza. */
export function brl(v: number): string {
  return BRL.format(Math.round(v) === 0 ? 0 : v).replace('-', '−')
}

export function formatPct(v: number): string {
  const pct = (v * 100).toFixed(1).replace('.', ',')
  return `${v >= 0 ? '+' : ''}${pct}%`
}
