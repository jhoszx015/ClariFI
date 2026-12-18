import type { LucideIcon } from 'lucide-react'
import { Bot, FileUp, Receipt } from 'lucide-react'
import { DASHBOARD_SIDEBAR_MENU, type SidebarNavItemDef } from '@/lib/nav/dashboard-sidebar-menu'

export type QuickActionBehavior = 'href' | 'open-ai-assistant'

export type DashboardQuickActionCatalogEntry = {
  /** Identificador estável para persistência. */
  id: string
  title: string
  description: string
  href: string
  icon: LucideIcon
  behavior: QuickActionBehavior
  accentClass: string
}

const DESCRIPTION_BY_HREF: Record<string, string> = {
  '/dashboard': 'Resumo e indicadores',
  '/dashboard/transacoes': 'Lançamentos e histórico',
  '/dashboard/orcamento': 'Quanto gastar por categoria',
  '/dashboard/patrimonio': 'Contas, investimentos e bens',
  '/dashboard/cartao': 'Fatura, limite e gastos',
  '/dashboard/metas': 'Objetivos e progresso',
  '/dashboard/diagnostico': 'Seu perfil financeiro',
  '/dashboard/coach': 'Sugestões a partir dos seus dados',
  '/dashboard/jornada': 'Jogo de decisões com dinheiro fictício',
}

const ACCENT_BY_HREF: Record<string, string> = {
  '/dashboard': 'text-primary',
  '/dashboard/transacoes': 'text-primary',
  '/dashboard/orcamento': 'text-primary',
  '/dashboard/cartao': 'text-emerald-600',
  '/dashboard/patrimonio': 'text-sky-600',
  '/dashboard/metas': 'text-rose-500',
  '/dashboard/diagnostico': 'text-violet-600',
  '/dashboard/coach': 'text-violet-500',
  '/dashboard/jornada': 'text-amber-600',
}

function navItemToCatalogEntry(item: SidebarNavItemDef): DashboardQuickActionCatalogEntry {
  const behavior: QuickActionBehavior =
    item.behavior === 'open-ai-assistant' ? 'open-ai-assistant' : 'href'
  return {
    id: `nav:${item.href}`,
    title: item.title,
    description: DESCRIPTION_BY_HREF[item.href] ?? 'Acesso rápido',
    href: item.href,
    icon: item.icon,
    behavior,
    accentClass: ACCENT_BY_HREF[item.href] ?? 'text-primary',
  }
}

/** Atalho derivado do fluxo de transações (como no painel original). */
const NOVA_TRANSACAO_ENTRY: DashboardQuickActionCatalogEntry = {
  id: 'shortcut:/dashboard/transacoes?add=1',
  title: 'Nova transação',
  description: 'Abrir formulário de lançamento',
  href: '/dashboard/transacoes?add=1',
  icon: Receipt,
  behavior: 'href',
  accentClass: 'text-primary',
}

/** Destinos fora do menu lateral que continuam disponíveis como atalho. */
const IMPORTAR_ENTRY: DashboardQuickActionCatalogEntry = {
  id: 'shortcut:/dashboard/importar',
  title: 'Importar extrato',
  description: 'Arquivo OFX ou CSV do banco',
  href: '/dashboard/importar',
  icon: FileUp,
  behavior: 'href',
  accentClass: 'text-primary',
}

const ASSISTENTE_ENTRY: DashboardQuickActionCatalogEntry = {
  id: 'shortcut:assistente-ia',
  title: 'Assistente de IA',
  description: 'Dúvidas em linguagem natural',
  href: '/dashboard/assistente-ia',
  icon: Bot,
  behavior: 'open-ai-assistant',
  accentClass: 'text-blue-500',
}

/**
 * Atalhos salvos antes da reorganização do menu apontam para abas que mudaram de lugar.
 * Cada id antigo leva ao destino novo equivalente (Finanças em conjunto some do catálogo
 * porque depende do modo casal/família e volta ao padrão).
 */
const LEGACY_QUICK_ACTION_IDS: Record<string, string> = {
  'nav:/dashboard/contas': 'nav:/dashboard/patrimonio',
  'nav:/dashboard/investimentos': 'nav:/dashboard/patrimonio',
  'nav:/dashboard/controle': 'nav:/dashboard/orcamento',
  'nav:/dashboard/conexao-bancaria': IMPORTAR_ENTRY.id,
  'nav:/dashboard/assistente-ia': ASSISTENTE_ENTRY.id,
}

export function resolveLegacyQuickActionId(id: string): string {
  return LEGACY_QUICK_ACTION_IDS[id] ?? id
}

/** Todas as opções exibidas no seletor (atalhos + itens do menu lateral). */
export function getDashboardQuickActionCatalog(): DashboardQuickActionCatalogEntry[] {
  const fromSidebar = DASHBOARD_SIDEBAR_MENU.flatMap((g) =>
    g.items.filter((item) => !item.requiresHousehold).map(navItemToCatalogEntry),
  )
  return [NOVA_TRANSACAO_ENTRY, IMPORTAR_ENTRY, ASSISTENTE_ENTRY, ...fromSidebar]
}

export function getQuickActionById(id: string): DashboardQuickActionCatalogEntry | undefined {
  return getDashboardQuickActionCatalog().find((e) => e.id === id)
}

export const DEFAULT_QUICK_ACTION_IDS: [string, string, string, string] = [
  NOVA_TRANSACAO_ENTRY.id,
  'nav:/dashboard/patrimonio',
  'nav:/dashboard/orcamento',
  'nav:/dashboard/cartao',
]

/** Chave legada (global); migrada para chave por usuário. */
export const QUICK_ACTIONS_STORAGE_KEY = 'clarifi.dashboard.quickActions.v1'

export function getQuickActionsStorageKey(userId: string): string {
  return `${QUICK_ACTIONS_STORAGE_KEY}:${userId}`
}

export const QUICK_ACTIONS_COUNT = 4 as const
