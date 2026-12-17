import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  defaultDashboardLayout,
  normalizeDashboardLayout,
  type DashboardLayout,
} from '@/lib/dashboard/dashboard-layout'

/** Layout do painel por conta local (o app guarda tudo no navegador). */
type DashboardLayoutState = {
  byUser: Record<string, DashboardLayout>
  setLayout: (userId: string, layout: DashboardLayout) => void
  resetLayout: (userId: string) => void
}

export const useDashboardLayoutStore = create<DashboardLayoutState>()(
  persist(
    (set) => ({
      byUser: {},
      setLayout: (userId, layout) =>
        set((s) => ({ byUser: { ...s.byUser, [userId]: normalizeDashboardLayout(layout) } })),
      resetLayout: (userId) =>
        set((s) => {
          const next = { ...s.byUser }
          delete next[userId]
          return { byUser: next }
        }),
    }),
    {
      name: 'clarifi-dashboard-layout',
      // v2: larguras em colunas (1/3, 1/2, 2/3, inteira), alturas de gráfico e blocos opcionais.
      version: 2,
      migrate: (persisted) => {
        const byUser = (persisted as { byUser?: Record<string, unknown> } | null)?.byUser ?? {}
        return {
          byUser: Object.fromEntries(
            Object.entries(byUser).map(([userId, layout]) => [userId, normalizeDashboardLayout(layout)]),
          ),
        } as DashboardLayoutState
      },
    },
  ),
)

export function selectDashboardLayout(userId: string | undefined) {
  return (s: DashboardLayoutState): DashboardLayout =>
    userId && s.byUser[userId] ? s.byUser[userId] : DEFAULT
}

const DEFAULT = defaultDashboardLayout()
