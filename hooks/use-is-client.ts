'use client'

import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/**
 * `false` no servidor e durante a hidratação; `true` depois, no cliente.
 * Substitui o padrão `useEffect(() => setMounted(true), [])` sem render em cascata.
 */
export function useIsClient() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
}
