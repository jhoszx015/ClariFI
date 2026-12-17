/**
 * Personalização do painel inicial: quais blocos aparecem, em que ordem e com que largura.
 * Lógica pura (sem React) para poder ser testada; o estado salvo vive em
 * `lib/store/dashboard-layout-store.ts`.
 */

export type BlockSize = 'half' | 'full'

export const DASHBOARD_BLOCKS = [
  { id: 'quick-actions', label: 'Ações rápidas', description: 'Atalhos para registrar e importar', size: 'full', resizable: false },
  { id: 'summary', label: 'Resumo do mês', description: 'Patrimônio, receitas, despesas e economia', size: 'full', resizable: false },
  { id: 'insights', label: 'Visão geral do mês', description: 'Previsão de saldo e pressão no orçamento', size: 'full', resizable: false },
  { id: 'charts', label: 'Gastos por categoria', description: 'Gráfico e leitura das categorias', size: 'full', resizable: false },
  { id: 'goals', label: 'Metas', description: 'Progresso das suas metas', size: 'half', resizable: true },
  { id: 'transactions', label: 'Transações recentes', description: 'Suas últimas movimentações', size: 'half', resizable: true },
  { id: 'alerts', label: 'Alertas', description: 'Entradas e saídas registradas recentemente', size: 'half', resizable: true },
  { id: 'coach', label: 'Coach financeiro', description: 'Recomendação de maior prioridade', size: 'half', resizable: true },
] as const

export type DashboardBlockId = (typeof DASHBOARD_BLOCKS)[number]['id']
export type DashboardBlockMeta = (typeof DASHBOARD_BLOCKS)[number]

export type DashboardLayout = {
  /** Todos os blocos, na ordem escolhida. */
  order: DashboardBlockId[]
  /** Blocos escondidos. */
  hidden: DashboardBlockId[]
  /** Largura escolhida para os blocos redimensionáveis (o resto usa o padrão). */
  size: Partial<Record<DashboardBlockId, BlockSize>>
}

const BLOCK_IDS = DASHBOARD_BLOCKS.map((b) => b.id) as DashboardBlockId[]
export const DASHBOARD_BLOCK_META = Object.fromEntries(DASHBOARD_BLOCKS.map((b) => [b.id, b])) as Record<
  DashboardBlockId,
  DashboardBlockMeta
>

export function isDashboardBlockId(value: unknown): value is DashboardBlockId {
  return typeof value === 'string' && (BLOCK_IDS as string[]).includes(value)
}

export function defaultDashboardLayout(): DashboardLayout {
  return { order: [...BLOCK_IDS], hidden: [], size: {} }
}

/** Modelos prontos: um ponto de partida que a pessoa ainda pode ajustar. */
export const DASHBOARD_PRESETS = [
  {
    id: 'completo',
    label: 'Completo',
    description: 'Todos os blocos',
    visible: [...BLOCK_IDS],
  },
  {
    id: 'essencial',
    label: 'Essencial',
    description: 'Números do mês e o que veio por último',
    visible: ['summary', 'insights', 'transactions', 'goals'],
  },
  {
    id: 'comportamento',
    label: 'Comportamento',
    description: 'Sinais, categorias e o coach',
    visible: ['insights', 'alerts', 'coach', 'charts', 'transactions'],
  },
] as const satisfies readonly { id: string; label: string; description: string; visible: readonly DashboardBlockId[] }[]

export type DashboardPresetId = (typeof DASHBOARD_PRESETS)[number]['id']

export function applyDashboardPreset(id: DashboardPresetId): DashboardLayout {
  const preset = DASHBOARD_PRESETS.find((p) => p.id === id) ?? DASHBOARD_PRESETS[0]
  const visible = [...preset.visible] as DashboardBlockId[]
  return {
    order: [...visible, ...BLOCK_IDS.filter((b) => !visible.includes(b))],
    hidden: BLOCK_IDS.filter((b) => !visible.includes(b)),
    size: {},
  }
}

/**
 * Corrige um layout salvo: descarta ids desconhecidos ou repetidos e acrescenta
 * no fim os blocos que ainda não existiam quando ele foi salvo.
 */
export function normalizeDashboardLayout(input: unknown): DashboardLayout {
  const raw = (input ?? {}) as { order?: unknown; hidden?: unknown; size?: unknown }
  const order: DashboardBlockId[] = []
  if (Array.isArray(raw.order)) {
    for (const id of raw.order) if (isDashboardBlockId(id) && !order.includes(id)) order.push(id)
  }
  for (const id of BLOCK_IDS) if (!order.includes(id)) order.push(id)
  const hidden = Array.isArray(raw.hidden)
    ? BLOCK_IDS.filter((id) => (raw.hidden as unknown[]).includes(id))
    : []
  const size: DashboardLayout['size'] = {}
  if (raw.size && typeof raw.size === 'object') {
    for (const [id, v] of Object.entries(raw.size as Record<string, unknown>)) {
      if (isDashboardBlockId(id) && DASHBOARD_BLOCK_META[id].resizable && (v === 'half' || v === 'full')) {
        if (v !== DASHBOARD_BLOCK_META[id].size) size[id] = v
      }
    }
  }
  return { order, hidden, size }
}

export function isDefaultDashboardLayout(layout: DashboardLayout): boolean {
  return (
    layout.hidden.length === 0 &&
    Object.keys(layout.size).length === 0 &&
    layout.order.every((id, i) => id === BLOCK_IDS[i])
  )
}

export function visibleDashboardBlocks(layout: DashboardLayout): DashboardBlockId[] {
  return layout.order.filter((id) => !layout.hidden.includes(id))
}

/** Esconde ou mostra; um bloco que volta entra no fim dos visíveis. */
export function setDashboardBlockHidden(
  layout: DashboardLayout,
  id: DashboardBlockId,
  hidden: boolean,
): DashboardLayout {
  const wasHidden = layout.hidden.includes(id)
  if (wasHidden === hidden) return layout
  if (hidden) return { ...layout, hidden: [...layout.hidden, id] }
  const visible = visibleDashboardBlocks(layout)
  const rest = layout.order.filter((b) => b !== id && !visible.includes(b))
  return {
    ...layout,
    order: [...visible, id, ...rest],
    hidden: layout.hidden.filter((h) => h !== id),
  }
}

export function blockSize(layout: DashboardLayout, id: DashboardBlockId): BlockSize {
  return layout.size[id] ?? DASHBOARD_BLOCK_META[id].size
}

export function toggleDashboardBlockSize(layout: DashboardLayout, id: DashboardBlockId): DashboardLayout {
  const meta = DASHBOARD_BLOCK_META[id]
  if (!meta.resizable) return layout
  const next: BlockSize = blockSize(layout, id) === 'half' ? 'full' : 'half'
  const size = { ...layout.size }
  if (next === meta.size) delete size[id]
  else size[id] = next
  return { ...layout, size }
}

/** Coloca `id` na posição de `targetId` (arrastar e soltar). */
export function moveDashboardBlockTo(
  layout: DashboardLayout,
  id: DashboardBlockId,
  targetId: DashboardBlockId,
): DashboardLayout {
  if (id === targetId) return layout
  const order = layout.order.filter((b) => b !== id)
  const to = order.indexOf(targetId)
  const from = layout.order.indexOf(id)
  const insertAt = from < layout.order.indexOf(targetId) ? to + 1 : to
  order.splice(insertAt, 0, id)
  return { ...layout, order }
}

/** Move um bloco uma posição entre os visíveis (setas do teclado). */
export function moveDashboardBlock(
  layout: DashboardLayout,
  id: DashboardBlockId,
  direction: -1 | 1,
): DashboardLayout {
  const visible = visibleDashboardBlocks(layout)
  const from = visible.indexOf(id)
  const to = from + direction
  if (from < 0 || to < 0 || to >= visible.length) return layout
  return moveDashboardBlockTo(layout, id, visible[to])
}

export type DashboardCell = { id: DashboardBlockId; span: 1 | 2 }

/**
 * Células da grade de 2 colunas: blocos "half" seguidos dividem a linha; um "half"
 * sem par ocupa a largura toda, para não deixar buraco.
 */
export function dashboardCells(layout: DashboardLayout): DashboardCell[] {
  const visible = visibleDashboardBlocks(layout)
  const cells: DashboardCell[] = []
  for (let i = 0; i < visible.length; i++) {
    const id = visible[i]
    const next = visible[i + 1]
    if (blockSize(layout, id) === 'half' && next && blockSize(layout, next) === 'half') {
      cells.push({ id, span: 1 }, { id: next, span: 1 })
      i++
    } else {
      cells.push({ id, span: 2 })
    }
  }
  return cells
}
