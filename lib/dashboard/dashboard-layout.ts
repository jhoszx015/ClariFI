/**
 * Personalização do painel inicial: quais blocos aparecem e em que ordem.
 * Lógica pura (sem React) para poder ser testada; o estado salvo vive em
 * `lib/store/dashboard-layout-store.ts`.
 */

export const DASHBOARD_BLOCKS = [
  { id: 'quick-actions', label: 'Ações rápidas', description: 'Atalhos para registrar e importar', width: 'full' },
  { id: 'summary', label: 'Resumo do mês', description: 'Patrimônio, receitas, despesas e economia', width: 'full' },
  { id: 'insights', label: 'Visão geral do mês', description: 'Previsão de saldo e pressão no orçamento', width: 'full' },
  { id: 'charts', label: 'Gastos por categoria', description: 'Gráfico e leitura das categorias', width: 'full' },
  { id: 'goals', label: 'Metas', description: 'Progresso das suas metas', width: 'half' },
  { id: 'transactions', label: 'Transações recentes', description: 'Suas últimas movimentações', width: 'half' },
  { id: 'alerts', label: 'Alertas', description: 'Entradas e saídas registradas recentemente', width: 'half' },
  { id: 'coach', label: 'Coach financeiro', description: 'Recomendação de maior prioridade', width: 'half' },
] as const

export type DashboardBlockId = (typeof DASHBOARD_BLOCKS)[number]['id']

export type DashboardLayout = {
  /** Todos os blocos, na ordem escolhida. */
  order: DashboardBlockId[]
  /** Blocos escondidos. */
  hidden: DashboardBlockId[]
}

const BLOCK_IDS = DASHBOARD_BLOCKS.map((b) => b.id) as DashboardBlockId[]
const WIDTH = Object.fromEntries(DASHBOARD_BLOCKS.map((b) => [b.id, b.width])) as Record<
  DashboardBlockId,
  'full' | 'half'
>

export function isDashboardBlockId(value: unknown): value is DashboardBlockId {
  return typeof value === 'string' && (BLOCK_IDS as string[]).includes(value)
}

export function defaultDashboardLayout(): DashboardLayout {
  return { order: [...BLOCK_IDS], hidden: [] }
}

/**
 * Corrige um layout salvo: descarta ids desconhecidos ou repetidos e acrescenta
 * no fim os blocos que ainda não existiam quando ele foi salvo.
 */
export function normalizeDashboardLayout(input: unknown): DashboardLayout {
  const raw = (input ?? {}) as { order?: unknown; hidden?: unknown }
  const order: DashboardBlockId[] = []
  if (Array.isArray(raw.order)) {
    for (const id of raw.order) if (isDashboardBlockId(id) && !order.includes(id)) order.push(id)
  }
  for (const id of BLOCK_IDS) if (!order.includes(id)) order.push(id)
  const hidden = Array.isArray(raw.hidden)
    ? BLOCK_IDS.filter((id) => (raw.hidden as unknown[]).includes(id))
    : []
  return { order, hidden }
}

export function isDefaultDashboardLayout(layout: DashboardLayout): boolean {
  return layout.hidden.length === 0 && layout.order.every((id, i) => id === BLOCK_IDS[i])
}

export function setDashboardBlockHidden(
  layout: DashboardLayout,
  id: DashboardBlockId,
  hidden: boolean,
): DashboardLayout {
  const next = layout.hidden.filter((h) => h !== id)
  if (hidden) next.push(id)
  return { ...layout, hidden: next }
}

/** Move um bloco uma posição entre os blocos visíveis (os escondidos não contam). */
export function moveDashboardBlock(
  layout: DashboardLayout,
  id: DashboardBlockId,
  direction: -1 | 1,
): DashboardLayout {
  const visible = layout.order.filter((b) => !layout.hidden.includes(b))
  const from = visible.indexOf(id)
  const to = from + direction
  if (from < 0 || to < 0 || to >= visible.length) return layout
  const other = visible[to]
  const order = [...layout.order]
  const a = order.indexOf(id)
  const b = order.indexOf(other)
  order[a] = other
  order[b] = id
  return { ...layout, order }
}

export type DashboardRow = { blocks: DashboardBlockId[] }

/**
 * Monta as linhas do painel: blocos "half" seguidos dividem a linha; um "half"
 * sem par ocupa a largura toda, para não deixar buraco.
 */
export function dashboardRows(layout: DashboardLayout): DashboardRow[] {
  const visible = layout.order.filter((id) => !layout.hidden.includes(id))
  const rows: DashboardRow[] = []
  for (let i = 0; i < visible.length; i++) {
    const id = visible[i]
    const next = visible[i + 1]
    if (WIDTH[id] === 'half' && next && WIDTH[next] === 'half') {
      rows.push({ blocks: [id, next] })
      i++
    } else {
      rows.push({ blocks: [id] })
    }
  }
  return rows
}
