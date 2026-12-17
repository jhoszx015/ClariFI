'use client'

import { useCallback, useSyncExternalStore } from 'react'

/**
 * Como a pessoa deixou o menu lateral: recolhido só nos ícones (computador) e quais
 * grupos estão fechados. É preferência de tela, como tema e sons, então fica neste
 * navegador (`clarifi-sidebar`) e vale para qualquer conta.
 */
export type SidebarPrefs = {
  collapsed: boolean
  closedGroups: string[]
}

const STORAGE_KEY = 'clarifi-sidebar'
const DEFAULTS: SidebarPrefs = { collapsed: false, closedGroups: [] }

/** Lê o que está salvo; qualquer valor estranho volta ao padrão (menu aberto, grupos abertos). */
export function parseSidebarPrefs(raw: string | null): SidebarPrefs {
  if (!raw) return DEFAULTS
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object') return DEFAULTS
    const { collapsed, closedGroups } = value as Record<string, unknown>
    return {
      collapsed: collapsed === true,
      closedGroups: Array.isArray(closedGroups)
        ? [...new Set(closedGroups.filter((id): id is string => typeof id === 'string'))]
        : [],
    }
  } catch {
    return DEFAULTS
  }
}

/** Abre ou fecha um grupo, sem repetir ids. */
export function withGroupOpen(prefs: SidebarPrefs, groupId: string, open: boolean): SidebarPrefs {
  const rest = prefs.closedGroups.filter((id) => id !== groupId)
  return { ...prefs, closedGroups: open ? rest : [...rest, groupId] }
}

let cache: SidebarPrefs | null = null
const listeners = new Set<() => void>()

function read(): SidebarPrefs {
  if (cache) return cache
  try {
    cache = parseSidebarPrefs(localStorage.getItem(STORAGE_KEY))
  } catch {
    cache = DEFAULTS
  }
  return cache
}

function write(next: SidebarPrefs) {
  cache = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    /* sem armazenamento: vale só até recarregar */
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Outra aba mudou o menu: relê na próxima leitura.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return
    cache = null
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useSidebarPrefs() {
  const prefs = useSyncExternalStore(subscribe, read, () => DEFAULTS)

  const setCollapsed = useCallback((collapsed: boolean) => {
    write({ ...read(), collapsed })
  }, [])

  const setGroupOpen = useCallback((groupId: string, open: boolean) => {
    write(withGroupOpen(read(), groupId, open))
  }, [])

  return { ...prefs, setCollapsed, setGroupOpen }
}
