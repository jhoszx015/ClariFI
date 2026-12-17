import { create } from 'zustand'

/**
 * Pedido de rever o tutorial do painel (Perfil → Preferências).
 * Fica só em memória: recarregar a página não reabre o tutorial.
 */
type TutorialState = {
  replay: boolean
  requestReplay: () => void
  clearReplay: () => void
}

export const useTutorialStore = create<TutorialState>()((set) => ({
  replay: false,
  requestReplay: () => set({ replay: true }),
  clearReplay: () => set({ replay: false }),
}))
