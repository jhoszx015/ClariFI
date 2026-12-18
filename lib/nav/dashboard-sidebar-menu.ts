import type { LucideIcon } from 'lucide-react'
import {
  LayoutDashboard,
  Receipt,
  Sparkles,
  Landmark,
  Target,
  Brain,
  Users,
  PieChart,
  CreditCard,
  Route,
} from 'lucide-react'

export type SidebarNavBehavior = 'link' | 'open-ai-assistant'

export type SidebarNavItemDef = {
  title: string
  href: string
  icon: LucideIcon
  behavior?: SidebarNavBehavior
  /** Só aparece com o modo casal/família ligado (Perfil → Preferências). */
  requiresHousehold?: boolean
}

export type SidebarNavGroupDef = {
  id: string
  title: string
  items: SidebarNavItemDef[]
}

/**
 * Fonte única para o menu lateral e o catálogo de atalhos do painel.
 * O Assistente de IA fica no botão flutuante, Importar extrato dentro de Transações,
 * e Perfil/Preferências no menu da conta, no rodapé do menu lateral.
 */
export const DASHBOARD_SIDEBAR_MENU: SidebarNavGroupDef[] = [
  {
    id: 'principal',
    title: 'Principal',
    items: [
      { title: 'Painel', href: '/dashboard', icon: LayoutDashboard },
      { title: 'Transações', href: '/dashboard/transacoes', icon: Receipt },
      { title: 'Orçamento', href: '/dashboard/orcamento', icon: PieChart },
    ],
  },
  {
    id: 'dinheiro',
    title: 'Seu dinheiro',
    items: [
      { title: 'Patrimônio', href: '/dashboard/patrimonio', icon: Landmark },
      { title: 'Cartão de crédito', href: '/dashboard/cartao', icon: CreditCard },
      { title: 'Metas', href: '/dashboard/metas', icon: Target },
      {
        title: 'Finanças em conjunto',
        href: '/dashboard/compartilhado',
        icon: Users,
        requiresHousehold: true,
      },
    ],
  },
  {
    id: 'comportamento',
    title: 'Comportamento',
    items: [
      { title: 'Diagnóstico', href: '/dashboard/diagnostico', icon: Brain },
      { title: 'Recomendações', href: '/dashboard/coach', icon: Sparkles },
      { title: 'Jornada', href: '/dashboard/jornada', icon: Route },
    ],
  },
]

/** Menu visível para a conta: esconde o que depende do modo casal/família quando ele está desligado. */
export function visibleSidebarMenu(householdEnabled: boolean): SidebarNavGroupDef[] {
  return DASHBOARD_SIDEBAR_MENU.map((group) => ({
    ...group,
    items: group.items.filter((item) => householdEnabled || !item.requiresHousehold),
  })).filter((group) => group.items.length > 0)
}
