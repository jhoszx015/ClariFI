import type { LucideIcon } from 'lucide-react'
import { Bot, LayoutGrid, LineChart, Move, PenLine } from 'lucide-react'

/** Ação que a pessoa faz no próprio painel para seguir adiante. */
export type DashboardTourAction = {
  /** O que fazer, em uma frase. */
  prompt: string
  /** Confirmação depois que a pessoa fez. */
  feedback: string
  /** Elemento, dentro do destaque, que fica com aria-selected="true" quando a ação acontece. */
  selects: string
}

export type DashboardTourStep = {
  id: string
  /** Valor de data-tour do elemento destacado. */
  target: string
  /** Alvo usado quando o principal não está visível (ex.: menu lateral fechado no celular). */
  fallbackTarget?: string
  title: string
  body: string
  /** Texto usado no lugar de body quando o destaque cai no fallbackTarget. */
  fallbackBody?: string
  icon: LucideIcon
  /** Passo prático: o destaque fica clicável e o passo avança sozinho quando a ação acontece. */
  action?: DashboardTourAction
  /** Folga do recorte em volta do alvo, em px. */
  spotlightPad?: number
}

export const DASHBOARD_TOUR_INTRO = {
  title: 'Um giro rápido pelo ClariFI',
  body: 'Cinco paradas, menos de um minuto. Dá para voltar ou sair quando quiser.',
  cta: 'Começar',
  skip: 'Agora não',
} as const

export const DASHBOARD_TOUR_FINISH = {
  title: 'Tudo pronto',
  body: 'Comece registrando um gasto ou uma receita. Para ver este giro de novo, vá em Perfil → Preferências.',
  cta: 'Começar a usar',
} as const

/** Aviso mostrado quando a pessoa sai antes do fim. */
export const DASHBOARD_TOUR_SKIPPED = {
  title: 'Tutorial fechado',
  description: 'Para ver de novo, vá em Perfil → Preferências → Rever tutorial.',
} as const

export const DASHBOARD_TOUR_STEPS: DashboardTourStep[] = [
  {
    id: 'menu',
    target: 'sidebar-nav',
    fallbackTarget: 'sidebar-toggle',
    title: 'Todas as páginas ficam aqui',
    body: 'Transações, Orçamento, Patrimônio, Metas e o Diagnóstico do seu jeito de lidar com dinheiro.',
    fallbackBody:
      'Toque aqui para abrir o menu com Transações, Orçamento, Patrimônio, Metas e Diagnóstico.',
    icon: LayoutGrid,
    spotlightPad: 4,
  },
  {
    id: 'actions',
    target: 'dashboard-actions',
    title: 'Tudo começa por um registro',
    body: 'Em Nova transação você anota um gasto ou uma receita. Os números do painel saem desses registros.',
    icon: PenLine,
    spotlightPad: 6,
  },
  {
    id: 'summary',
    target: 'dashboard-summary',
    title: 'Seu mês em quatro números',
    body: 'Patrimônio, receitas, despesas e economia, cada um com o histórico dos últimos meses.',
    icon: LineChart,
    action: {
      prompt: 'Clique em Despesas para trocar o gráfico.',
      feedback: 'Isso. Cada número tem o seu gráfico.',
      selects: '[role="tab"]',
    },
    spotlightPad: 4,
  },
  {
    id: 'edit',
    target: 'dashboard-edit',
    title: 'O painel é seu',
    body: 'Em Editar painel você arrasta os blocos, muda o tamanho e adiciona outros.',
    icon: Move,
    spotlightPad: 6,
  },
  {
    id: 'assistant',
    target: 'floating-assistant',
    title: 'Ficou com dúvida?',
    body: 'Pergunte ao Assistente sobre os seus números. Ele só usa o que você registrou.',
    icon: Bot,
    spotlightPad: 6,
  },
]
