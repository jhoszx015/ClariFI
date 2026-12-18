import { describe, expect, it } from 'vitest'
import { CHARACTER, JOURNEY_CARDS, getCard } from './cards'
import {
  allocate,
  availableToAllocate,
  chooseOption,
  continueAfterCard,
  createJourney,
  currentCard,
  fixedTotal,
  journeyReport,
  monthsForGoal,
  netWorth,
  nextMonth,
  rand,
} from './engine'
import type { Allocation, JourneyState } from './types'

/** Opção "cuidadosa" de cada carta (o que um bom planejamento faria). */
const PRUDENT: Record<string, string> = {
  'promo-fone': 'esperar',
  delivery: 'cozinhar',
  viagem: 'ir-economizando',
  'black-friday': 'nao',
  liquidacao: 'so-a-calca',
  'happy-hour': 'uma',
  celular: 'ficar',
  assinaturas: 'cortar',
  aluguel: 'negociar',
  academia: 'parque',
  primo: 'recusar',
  dentista: 'tratar',
  notebook: 'consertar',
  geladeira: 'consertar',
  'conta-luz': 'pagar',
  veterinario: 'pagar',
  freela: 'aceitar',
  curso: 'fazer',
  desapego: 'vender',
  'decimo-terceiro': 'guardar',
  restituicao: 'guardar',
  'mercado-queda': 'manter',
  influenciador: 'ignorar',
  'dentista-volta': 'pagar',
  promocao: 'guardar-diferenca',
  'primo-devolve': 'receber',
  golpe: 'aceitar-perda',
}

/** Opção impulsiva de cada carta. */
const IMPULSIVE: Record<string, string> = {
  'promo-fone': 'comprar',
  delivery: 'pedir',
  viagem: 'ir',
  'black-friday': 'parcelar',
  liquidacao: 'aproveitar',
  'happy-hour': 'todas',
  celular: 'parcelar',
  assinaturas: 'manter',
  aluguel: 'aceitar',
  academia: 'mensal',
  primo: 'emprestar',
  dentista: 'adiar',
  notebook: 'novo',
  geladeira: 'rotativo',
  'conta-luz': 'rotativo',
  veterinario: 'rotativo',
  freela: 'descansar',
  curso: 'agora-nao',
  desapego: 'guardar',
  'decimo-terceiro': 'gastar',
  restituicao: 'comemorar',
  'mercado-queda': 'resgatar',
  influenciador: 'entrar',
  'dentista-volta': 'rotativo',
  promocao: 'subir-padrao',
  'primo-devolve': 'receber',
  golpe: 'aceitar-perda',
}

type Strategy = {
  pick: (s: JourneyState, step: number) => string
  split: (s: JourneyState) => Allocation
}

const prudentSplit = (s: JourneyState): Allocation => {
  const available = availableToAllocate(s)
  const debt = Math.min(s.cardDebt, available)
  const room = Math.max(0, 2 * fixedTotal(s) - s.reserve)
  const reserve = Math.min(room, available - debt)
  return { debt, reserve, invest: available - debt - reserve }
}

const STRATEGIES: Record<string, Strategy> = {
  prudent: { pick: (s) => PRUDENT[currentCard(s)!.id], split: prudentSplit },
  impulsive: {
    pick: (s) => IMPULSIVE[currentCard(s)!.id],
    split: () => ({ debt: 0, reserve: 0, invest: 0 }),
  },
  // Acerta quase sempre, paga o cartão e guarda a sobra.
  good: {
    pick: (s, step) => (rand(s.seed, 'good', step) < 0.85 ? PRUDENT : IMPULSIVE)[currentCard(s)!.id],
    split: prudentSplit,
  },
  // Acerta em dois terços das cartas.
  mixed: {
    pick: (s, step) =>
      (rand(s.seed, 'mixed', step) < 0.65 ? PRUDENT : IMPULSIVE)[currentCard(s)!.id],
    split: prudentSplit,
  },
}

function play(seed: number, goal: number, strategy: Strategy): JourneyState {
  let s = createJourney({ goal, seed })
  let step = 0
  while (s.phase !== 'ended' && step < 500) {
    step++
    if (s.phase === 'card') s = chooseOption(s, strategy.pick(s, step))
    else if (s.phase === 'card-result') s = continueAfterCard(s)
    else if (s.phase === 'allocate') s = allocate(s, strategy.split(s))
    else if (s.phase === 'summary') s = nextMonth(s)
  }
  return s
}

function winRate(goal: number, strategy: Strategy, runs = 400): number {
  let wins = 0
  for (let seed = 1; seed <= runs; seed++) if (play(seed, goal, strategy).outcome === 'goal') wins++
  return wins / runs
}

describe('Jornada: cartas', () => {
  it('toda opção usada nas estratégias existe', () => {
    for (const map of [PRUDENT, IMPULSIVE]) {
      for (const [cardId, optionId] of Object.entries(map)) {
        expect(getCard(cardId).options.some((o) => o.id === optionId), `${cardId}.${optionId}`).toBe(true)
      }
    }
    expect(Object.keys(PRUDENT).sort()).toEqual(JOURNEY_CARDS.map((c) => c.id).sort())
  })

  it('ids únicos, textos curtos e cartas agendadas existentes', () => {
    const ids = JOURNEY_CARDS.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const card of JOURNEY_CARDS) {
      expect(card.text.length, card.id).toBeLessThanOrEqual(110)
      expect(card.options.length).toBeGreaterThan(0)
      for (const o of card.options) {
        expect(o.lesson.length, `${card.id}.${o.id}`).toBeLessThanOrEqual(110)
        for (const e of o.effects) if (e.kind === 'schedule') expect(getCard(e.cardId).scheduledOnly).toBe(true)
      }
    }
  })
})

describe('Jornada: regras', () => {
  it('começa no mês 1 com salário e custos lançados e duas cartas', () => {
    const s = createJourney({ goal: 10000, seed: 7 })
    expect(s.month).toBe(1)
    expect(s.months).toBe(monthsForGoal(10000))
    expect(s.cash).toBe(CHARACTER.cash + CHARACTER.income - fixedTotal(s))
    expect(s.hand).toHaveLength(2)
    expect(s.phase).toBe('card')
    expect(s.history[0]).toEqual({ month: 0, netWorth: CHARACTER.cash - CHARACTER.cardDebt })
  })

  it('todo mês traz duas cartas', () => {
    for (const name of Object.keys(STRATEGIES)) {
      for (let seed = 1; seed <= 80; seed++) {
        let s = createJourney({ goal: 15000, seed })
        let step = 0
        while (s.phase !== 'ended' && step < 600) {
          step++
          if (s.phase === 'card' && s.handIndex === 0) expect(s.hand, `${name} seed ${seed} mês ${s.month}`).toHaveLength(2)
          if (s.phase === 'card') s = chooseOption(s, STRATEGIES[name].pick(s, step))
          else if (s.phase === 'card-result') s = continueAfterCard(s)
          else if (s.phase === 'allocate') s = allocate(s, STRATEGIES[name].split(s))
          else s = nextMonth(s)
        }
      }
    }
  })

  it('a mesma partida dá sempre o mesmo resultado', () => {
    const a = play(42, 10000, STRATEGIES.mixed)
    const b = play(42, 10000, STRATEGIES.mixed)
    expect(a).toEqual(b)
  })

  it('o dinheiro sempre fecha a conta', () => {
    for (const name of Object.keys(STRATEGIES)) {
      for (let seed = 1; seed <= 60; seed++) {
        const s = play(seed, 12000, STRATEGIES[name])
        const t = s.totals
        const expected =
          s.history[0].netWorth + t.income - t.fixed + t.extra - t.spent + t.yields + t.market - t.interest - t.fees - t.lost
        expect(Math.abs(netWorth(s) - expected), `${name} seed ${seed}`).toBeLessThan(0.05)
      }
    }
  })

  it('parcelar derruba o patrimônio na hora e as parcelas saem mês a mês', () => {
    let s = createJourney({ goal: 10000, seed: 1 })
    s = { ...s, hand: ['celular', 'freela'], handIndex: 0 }
    const before = netWorth(s)
    s = chooseOption(s, 'parcelar')
    expect(netWorth(s)).toBe(before - 4800)
    expect(s.cash).toBe(createJourney({ goal: 10000, seed: 1 }).cash)
    s = continueAfterCard(s)
    s = chooseOption(s, 'aceitar')
    s = continueAfterCard(s)
    s = nextMonth(allocate(s, { debt: 0, reserve: 0, invest: 0 }))
    expect(s.openingLines).toContainEqual({ label: 'Parcelas', amount: -400, transfer: true })
    expect(s.installments[0].remaining).toBe(11)
  })

  it('a reserva cobre o que falta antes do cheque especial', () => {
    let s = createJourney({ goal: 10000, seed: 3 })
    s = { ...s, reserve: 1000, cash: -300, phase: 'allocate' }
    s = allocate(s, { debt: 0, reserve: 0, invest: 0 })
    expect(s.cash).toBe(0)
    expect(s.reserve).toBeCloseTo(700 * 1.007, 2)
    expect(s.totals.reserveCovered).toBe(300)
    expect(s.redStreak).toBe(0)
  })

  it('três meses seguidos no vermelho encerram a jornada', () => {
    let s = createJourney({ goal: 20000, seed: 5 })
    for (let i = 0; i < 3; i++) {
      s = { ...s, cash: -5000, reserve: 0, invested: 0, phase: 'allocate' }
      s = allocate(s, { debt: 0, reserve: 0, invest: 0 })
      if (i < 2) s = nextMonth(s)
    }
    expect(s.outcome).toBe('sufoco')
    expect(nextMonth(s).phase).toBe('ended')
  })

  it('a divisão da sobra nunca passa do disponível', () => {
    let s = createJourney({ goal: 10000, seed: 9 })
    s = { ...s, phase: 'allocate', cash: 1000, cardDebt: 300 }
    s = allocate(s, { debt: 5000, reserve: 5000, invest: 5000 })
    expect(s.cardDebt).toBe(0)
    expect(s.cash).toBe(0)
    expect(s.reserve).toBeCloseTo(700 * 1.007, 2)
  })

  it('ignora ações fora da fase', () => {
    const s = createJourney({ goal: 10000, seed: 2 })
    expect(allocate(s, { debt: 1, reserve: 1, invest: 1 })).toBe(s)
    expect(nextMonth(s)).toBe(s)
    expect(chooseOption(s, 'nao-existe')).toBe(s)
  })

  it('adiar o dentista traz a conta maior dois meses depois', () => {
    let s = createJourney({ goal: 10000, seed: 11 })
    s = { ...s, hand: ['dentista', 'freela'], handIndex: 0 }
    s = chooseOption(s, 'adiar')
    expect(s.scheduled).toContainEqual({ cardId: 'dentista-volta', month: 3 })
    s = continueAfterCard(chooseOption(continueAfterCard(s), 'aceitar'))
    s = nextMonth(allocate(s, prudentSplit(s)))
    expect(s.hand).not.toContain('dentista-volta')
    while (s.phase !== 'allocate') s = s.phase === 'card' ? chooseOption(s, PRUDENT[currentCard(s)!.id]) : continueAfterCard(s)
    s = nextMonth(allocate(s, prudentSplit(s)))
    expect(s.month).toBe(3)
    expect(s.hand[0]).toBe('dentista-volta')
  })

  it('o relatório aponta juros e conquistas', () => {
    const impulsive = play(4, 10000, STRATEGIES.impulsive)
    expect(journeyReport(impulsive).slips.join(' ')).toMatch(/Juros/)
    const prudent = play(4, 10000, STRATEGIES.prudent)
    expect(prudent.achievements).toContain('livre-do-rotativo')
    expect(journeyReport(prudent).good.length).toBeGreaterThan(0)
  })
})

describe('Jornada: equilíbrio', () => {
  for (const goal of [2000, 5000, 10000, 15000]) {
    it(`objetivo de ${goal}: quem acerta chega, quem acerta a maioria quase sempre chega, impulso não chega`, () => {
      expect(winRate(goal, STRATEGIES.prudent)).toBeGreaterThanOrEqual(0.95)
      const good = winRate(goal, STRATEGIES.good)
      expect(good).toBeGreaterThanOrEqual(0.65)
      expect(good).toBeLessThan(0.95)
      const mixed = winRate(goal, STRATEGIES.mixed)
      expect(mixed).toBeGreaterThan(0.1)
      expect(mixed).toBeLessThan(good)
      // Num objetivo pequeno e curto, a sorte às vezes salva quem gasta por impulso.
      expect(winRate(goal, STRATEGIES.impulsive)).toBeLessThanOrEqual(0.05)
    })
  }

  it('prazos entre 5 e 18 meses, crescendo com o objetivo', () => {
    const months = [2000, 5000, 10000, 15000].map(monthsForGoal)
    expect(months[0]).toBeGreaterThanOrEqual(5)
    expect(months[3]).toBeLessThanOrEqual(18)
    expect([...months].sort((a, b) => a - b)).toEqual(months)
    expect(monthsForGoal(10000)).toBe(12)
  })
})
