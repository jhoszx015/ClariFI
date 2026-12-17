'use client'

import * as React from 'react'
import {
  applyThemeToDocument,
  getSystemTheme,
  readStoredTheme,
  type Theme,
  CLARIFI_THEME_STORAGE_KEY,
} from '@/lib/theme/clarifi-theme'
import {
  captureScrollPositions,
  restoreScrollPositionsSoon,
} from '@/lib/theme/preserve-scroll'
import { playSound } from '@/lib/sound/ui-sounds'

/** Ponto (em px da janela) de onde o novo tema se abre em círculo. */
export type ThemeOrigin = { x: number; y: number }

type ThemeContextValue = {
  theme: Theme
  setTheme: (theme: Theme, origin?: ThemeOrigin) => void
  resolvedTheme: 'light' | 'dark'
  systemTheme: 'light' | 'dark'
}

const ThemeContext = React.createContext<ThemeContextValue | undefined>(undefined)

const noopSetTheme = () => {}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<Theme>('system')
  const [resolvedTheme, setResolvedTheme] = React.useState<'light' | 'dark'>(() => {
    if (typeof document === 'undefined') return 'light'
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  })
  const [systemTheme, setSystemTheme] = React.useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light'
    return getSystemTheme()
  })

  React.useEffect(() => {
    const stored = readStoredTheme()
    setThemeState(stored)
    setSystemTheme(getSystemTheme())
    setResolvedTheme(applyThemeToDocument(stored))
  }, [])

  React.useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
      const nextSystem = getSystemTheme()
      setSystemTheme(nextSystem)
      if (readStoredTheme() === 'system') {
        const scroll = captureScrollPositions()
        setResolvedTheme(applyThemeToDocument('system'))
        restoreScrollPositionsSoon(scroll)
      }
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const setTheme = React.useCallback((next: Theme, origin?: ThemeOrigin) => {
    const scroll = captureScrollPositions()
    setThemeState(next)
    try {
      localStorage.setItem(CLARIFI_THEME_STORAGE_KEY, next)
    } catch {
      /* ignore */
    }
    if (next === 'system') {
      setSystemTheme(getSystemTheme())
    }

    const wasDark = document.documentElement.classList.contains('dark')
    const willBeDark = next === 'dark' || (next === 'system' && getSystemTheme() === 'dark')
    if (origin && wasDark !== willBeDark) playSound(willBeDark ? 'themeDark' : 'themeLight')
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> }
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    // Novo tema se abre em círculo a partir do botão (View Transitions). Sem suporte, troca direto.
    if (origin && wasDark !== willBeDark && doc.startViewTransition && !reduced) {
      const root = document.documentElement
      root.classList.add('theme-circle-transition')
      const transition = doc.startViewTransition(() => {
        setResolvedTheme(applyThemeToDocument(next))
      })
      const radius = Math.hypot(
        Math.max(origin.x, window.innerWidth - origin.x),
        Math.max(origin.y, window.innerHeight - origin.y),
      )
      transition.ready
        .then(() => {
          const anim = root.animate(
            {
              clipPath: [
                `circle(0px at ${origin.x}px ${origin.y}px)`,
                `circle(${radius}px at ${origin.x}px ${origin.y}px)`,
              ],
            },
            {
              duration: 700,
              easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
              pseudoElement: '::view-transition-new(root)',
            },
          )
          return anim.finished
        })
        .catch(() => {})
        .finally(() => {
          root.classList.remove('theme-circle-transition')
          restoreScrollPositionsSoon(scroll)
        })
      return
    }

    setResolvedTheme(applyThemeToDocument(next))
    restoreScrollPositionsSoon(scroll)
  }, [])

  const value = React.useMemo(
    () => ({ theme, setTheme, resolvedTheme, systemTheme }),
    [theme, setTheme, resolvedTheme, systemTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = React.useContext(ThemeContext)
  if (!ctx) {
    return {
      theme: 'system',
      setTheme: noopSetTheme,
      resolvedTheme: 'light',
      systemTheme: 'light',
    }
  }
  return ctx
}
