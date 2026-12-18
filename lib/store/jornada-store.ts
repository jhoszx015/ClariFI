import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createJourney } from '@/lib/jornada/engine'
import type { JourneyState } from '@/lib/jornada/types'

/**
 * Partidas da Jornada por conta local. Fica numa chave própria e marcada como simulação:
 * nada daqui entra em transações, painel, recomendações ou no Assistente.
 */

export type JourneyBest = { goal: number; monthsUsed: number; deadline: number }

export type UserJourneys = {
  current: JourneyState | null
  best: JourneyBest | null
  played: number
  wins: number
}

type JornadaState = {
  byUser: Record<string, UserJourneys>
  start: (userId: string, goal: number, goalLabel: string) => void
  /** Aplica uma função do motor à partida atual e registra o fim da jornada. */
  apply: (userId: string, step: (s: JourneyState) => JourneyState) => void
  abandon: (userId: string) => void
  removeUser: (userId: string) => void
}

const EMPTY: UserJourneys = { current: null, best: null, played: 0, wins: 0 }

function isBetter(next: JourneyBest, prev: JourneyBest | null): boolean {
  if (!prev) return true
  const margin = next.deadline - next.monthsUsed
  const prevMargin = prev.deadline - prev.monthsUsed
  return margin > prevMargin || (margin === prevMargin && next.goal > prev.goal)
}

export const useJornadaStore = create<JornadaState>()(
  persist(
    (set) => ({
      byUser: {},
      start: (userId, goal, goalLabel) =>
        set((s) => {
          const prev = s.byUser[userId] ?? EMPTY
          const seed = Math.floor(Math.random() * 2 ** 31)
          return { byUser: { ...s.byUser, [userId]: { ...prev, current: createJourney({ goal, goalLabel, seed }) } } }
        }),
      apply: (userId, step) =>
        set((s) => {
          const prev = s.byUser[userId]
          if (!prev?.current) return s
          const next = step(prev.current)
          if (next === prev.current) return s
          let { best, played, wins } = prev
          if (prev.current.phase !== 'ended' && next.phase === 'ended') {
            played += 1
            if (next.outcome === 'goal') {
              wins += 1
              const result = { goal: next.goal, monthsUsed: next.month, deadline: next.months }
              if (isBetter(result, best)) best = result
            }
          }
          return { byUser: { ...s.byUser, [userId]: { current: next, best, played, wins } } }
        }),
      abandon: (userId) =>
        set((s) => {
          const prev = s.byUser[userId]
          if (!prev) return s
          return { byUser: { ...s.byUser, [userId]: { ...prev, current: null } } }
        }),
      removeUser: (userId) =>
        set((s) => {
          const next = { ...s.byUser }
          delete next[userId]
          return { byUser: next }
        }),
    }),
    {
      name: 'clarifi-jornada',
      version: 1,
      partialize: (s) => ({ byUser: s.byUser }),
    },
  ),
)

export function selectUserJourneys(userId: string | null | undefined) {
  return (s: JornadaState): UserJourneys => (userId ? (s.byUser[userId] ?? EMPTY) : EMPTY)
}
