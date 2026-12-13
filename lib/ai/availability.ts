import { useSyncExternalStore } from 'react'

/**
 * Disponibilidade da IA no navegador. Consulta `/api/ai-status` uma vez por carregamento de página
 * e é atualizada quando uma chamada à IA volta com `error: 'unavailable'`.
 * Enquanto não há resposta, o estado é 'checking'; em erro de rede, assume 'available' e deixa a
 * própria chamada mostrar o erro.
 */
export type AiAvailabilityState = 'checking' | 'available' | 'unavailable'

export const AI_UNAVAILABLE_MESSAGE =
  'Os recursos de IA estão indisponíveis nesta versão do ClariFI. O restante do app funciona normalmente.'

let state: AiAvailabilityState = 'checking'
let started = false
const listeners = new Set<() => void>()

function setState(next: AiAvailabilityState) {
  if (state === next) return
  state = next
  for (const listener of listeners) listener()
}

/** Chamado quando a rota de IA responde que está indisponível. */
export function markAiUnavailable() {
  setState('unavailable')
}

function ensureChecked() {
  if (started || typeof window === 'undefined') return
  started = true
  fetch('/api/ai-status', { cache: 'no-store' })
    .then((r) => r.json() as Promise<{ available?: boolean }>)
    .then((data) => setState(data.available === false ? 'unavailable' : 'available'))
    .catch(() => setState('available'))
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  ensureChecked()
  return () => listeners.delete(listener)
}

export function useAiAvailability(): AiAvailabilityState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => 'checking',
  )
}
