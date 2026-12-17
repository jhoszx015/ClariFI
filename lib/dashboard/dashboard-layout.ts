/**
 * Personalização do painel inicial: quais blocos aparecem, em que ordem, com que largura
 * e (nos gráficos) com que altura. Lógica pura (sem React) para poder ser testada; o estado
 * salvo vive em `lib/store/dashboard-layout-store.ts`.
 *
 * No computador a grade tem 6 colunas: um bloco ocupa 2 (1/3), 3 (1/2), 4 (2/3) ou 6
 * (largura inteira). Os blocos seguem a ordem da lista e quebram linha quando não cabem;
 * no celular tudo fica numa coluna só.
 */

export type BlockWidth = 2 | 3 | 4 | 6
export type ChartHeight = 'compact' | 'regular' | 'tall'

export const BLOCK_WIDTHS: readonly BlockWidth[] = [2, 3, 4, 6]
export const CHART_HEIGHTS: readonly ChartHeight[] = ['compact', 'regular', 'tall']

export const WIDTH_LABEL: Record<BlockWidth, string> = { 2: '1/3', 3: '1/2', 4: '2/3', 6: 'inteira' }
export const HEIGHT_LABEL: Record<ChartHeight, string> = { compact: 'baixo', regular: 'médio', tall: 'alto' }

type BlockDef = {
  id: string
  label: string
  description: string
  /** Largura padrão. */
  width: BlockWidth
  /** Larguras em que o conteúdo continua legível. */
  widths: readonly BlockWidth[]
  /** O bloco tem gráfico com altura ajustável. */
  heights?: boolean
  /** Bloco opcional: começa fora do painel e entra por "Adicionar bloco". */
  optional?: boolean
}

const WIDE: readonly BlockWidth[] = [4, 6]
const ANY: readonly BlockWidth[] = [2, 3, 4, 6]

export const DASHBOARD_BLOCKS = [
  { id: 'quick-actions', label: 'Ações rápidas', description: 'Atalhos para registrar e importar', width: 6, widths: WIDE },
  { id: 'summary', label: 'Visão do mês', description: 'Patrimônio, receitas, despesas e economia', width: 6, widths: WIDE, heights: true },
  { id: 'insights', label: 'Visão geral do mês', description: 'Previsão de saldo e pressão no orçamento', width: 6, widths: WIDE },
  { id: 'charts', label: 'Gastos por categoria', description: 'Gráfico e leitura das categorias', width: 6, widths: WIDE },
  { id: 'goals', label: 'Metas', description: 'Progresso das suas metas', width: 3, widths: ANY },
  { id: 'transactions', label: 'Transações recentes', description: 'Suas últimas movimentações', width: 3, widths: ANY },
  { id: 'alerts', label: 'Alertas', description: 'Entradas e saídas registradas recentemente', width: 3, widths: ANY },
  { id: 'coach', label: 'Recomendações', description: 'Recomendação de maior prioridade', width: 3, widths: ANY },
  { id: 'budget', label: 'Orçamento do mês', description: 'Quanto já foi gasto do que você orçou', width: 3, widths: ANY, optional: true },
  { id: 'card', label: 'Cartão de crédito', description: 'Fatura do mês e uso do limite', width: 3, widths: ANY, optional: true },
  { id: 'investments', label: 'Investimentos', description: 'Onde está investido, pelas aplicações cadastradas', width: 3, widths: ANY, optional: true },
] as const satisfies readonly BlockDef[]

export type DashboardBlockId = (typeof DASHBOARD_BLOCKS)[number]['id']
export type DashboardBlockMeta = BlockDef & { id: DashboardBlockId }

export type DashboardLayout = {
  /** Todos os blocos, na ordem escolhida. */
  order: DashboardBlockId[]
  /** Blocos fora do painel (ficam em "Adicionar bloco"). */
  hidden: DashboardBlockId[]
  /** Larguras diferentes do padrão. */
  width: Partial<Record<DashboardBlockId, BlockWidth>>
  /** Alturas de gráfico diferentes do padrão. */
  height: Partial<Record<DashboardBlockId, ChartHeight>>
}

const BLOCK_IDS = DASHBOARD_BLOCKS.map((b) => b.id) as DashboardBlockId[]

export const DASHBOARD_BLOCK_META = Object.fromEntries(DASHBOARD_BLOCKS.map((b) => [b.id, b])) as Record<
  DashboardBlockId,
  DashboardBlockMeta
>

const OPTIONAL_IDS = BLOCK_IDS.filter((id) => DASHBOARD_BLOCK_META[id].optional)

export function isDashboardBlockId(value: unknown): value is DashboardBlockId {
  return typeof value === 'string' && (BLOCK_IDS as string[]).includes(value)
}

export function defaultDashboardLayout(): DashboardLayout {
  return { order: [...BLOCK_IDS], hidden: [...OPTIONAL_IDS], width: {}, height: {} }
}

/** Modelos prontos: um ponto de partida que a pessoa ainda pode ajustar. */
export const DASHBOARD_PRESETS = [
  {
    id: 'completo',
    label: 'Completo',
    description: 'Os blocos padrão do painel',
    visible: BLOCK_IDS.filter((id) => !OPTIONAL_IDS.includes(id)),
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
    description: 'Sinais, categorias e recomendações',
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
    width: {},
    height: {},
  }
}

function isBlockWidth(v: unknown): v is BlockWidth {
  return v === 2 || v === 3 || v === 4 || v === 6
}

function isChartHeight(v: unknown): v is ChartHeight {
  return v === 'compact' || v === 'regular' || v === 'tall'
}

/**
 * Corrige um layout salvo: descarta ids desconhecidos ou repetidos e valores inválidos,
 * converte o formato antigo (`size: half | full`) e acrescenta no fim os blocos que ainda
 * não existiam quando ele foi salvo (os opcionais entram escondidos).
 */
export function normalizeDashboardLayout(input: unknown): DashboardLayout {
  const raw = (input ?? {}) as { order?: unknown; hidden?: unknown; size?: unknown; width?: unknown; height?: unknown }
  const order: DashboardBlockId[] = []
  if (Array.isArray(raw.order)) {
    for (const id of raw.order) if (isDashboardBlockId(id) && !order.includes(id)) order.push(id)
  }
  const isNew = BLOCK_IDS.filter((id) => !order.includes(id))
  order.push(...isNew)

  const savedHidden = Array.isArray(raw.hidden) ? (raw.hidden as unknown[]) : []
  const hidden = BLOCK_IDS.filter(
    (id) => savedHidden.includes(id) || (isNew.includes(id) && OPTIONAL_IDS.includes(id)),
  )

  const width: DashboardLayout['width'] = {}
  const wantWidth = (id: DashboardBlockId, w: BlockWidth) => {
    const meta = DASHBOARD_BLOCK_META[id]
    if (w !== meta.width && meta.widths.includes(w)) width[id] = w
  }
  if (raw.width && typeof raw.width === 'object') {
    for (const [id, v] of Object.entries(raw.width as Record<string, unknown>)) {
      if (isDashboardBlockId(id) && isBlockWidth(v)) wantWidth(id, v)
    }
  } else if (raw.size && typeof raw.size === 'object') {
    // Formato anterior: meia largura ou largura inteira. Lá, uma metade sem par ao lado
    // ocupava a linha toda; aqui ela vira largura inteira para o painel continuar igual.
    const size = raw.size as Record<string, unknown>
    const half = (id: DashboardBlockId) =>
      DASHBOARD_BLOCK_META[id].widths.includes(3) && (size[id] ?? (DASHBOARD_BLOCK_META[id].width === 3 ? 'half' : 'full')) === 'half'
    const visible = order.filter((id) => !hidden.includes(id))
    for (let i = 0; i < visible.length; i++) {
      const id = visible[i]
      const next = visible[i + 1]
      if (half(id) && next && half(next)) {
        wantWidth(id, 3)
        wantWidth(next, 3)
        i++
      } else {
        wantWidth(id, 6)
      }
    }
    for (const id of hidden) if (size[id] === 'full' || size[id] === 'half') wantWidth(id, size[id] === 'half' ? 3 : 6)
  }

  const height: DashboardLayout['height'] = {}
  if (raw.height && typeof raw.height === 'object') {
    for (const [id, v] of Object.entries(raw.height as Record<string, unknown>)) {
      if (isDashboardBlockId(id) && DASHBOARD_BLOCK_META[id].heights && isChartHeight(v) && v !== 'regular') {
        height[id] = v
      }
    }
  }

  return { order, hidden, width, height }
}

export function visibleDashboardBlocks(layout: DashboardLayout): DashboardBlockId[] {
  return layout.order.filter((id) => !layout.hidden.includes(id))
}

/** O painel está como veio de fábrica (mesmos blocos, ordem e tamanhos). */
export function isDefaultDashboardLayout(layout: DashboardLayout): boolean {
  const def = defaultDashboardLayout()
  return (
    visibleDashboardBlocks(layout).join() === visibleDashboardBlocks(def).join() &&
    Object.keys(layout.width).length === 0 &&
    Object.keys(layout.height).length === 0
  )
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

export function blockWidth(layout: DashboardLayout, id: DashboardBlockId): BlockWidth {
  return layout.width[id] ?? DASHBOARD_BLOCK_META[id].width
}

export function blockHeight(layout: DashboardLayout, id: DashboardBlockId): ChartHeight {
  return layout.height[id] ?? 'regular'
}

/** Define a largura; valores que o bloco não aceita são ignorados. */
export function setDashboardBlockWidth(
  layout: DashboardLayout,
  id: DashboardBlockId,
  next: BlockWidth,
): DashboardLayout {
  const meta = DASHBOARD_BLOCK_META[id]
  if (!meta.widths.includes(next) || blockWidth(layout, id) === next) return layout
  const width = { ...layout.width }
  if (next === meta.width) delete width[id]
  else width[id] = next
  return { ...layout, width }
}

/** Largura permitida mais próxima de um valor contínuo (em colunas), para o arrasto da alça. */
export function nearestBlockWidth(id: DashboardBlockId, columns: number): BlockWidth {
  const allowed = DASHBOARD_BLOCK_META[id].widths
  return allowed.reduce((best, w) => (Math.abs(w - columns) < Math.abs(best - columns) ? w : best), allowed[0])
}

/** Próxima largura permitida, para cima ou para baixo (teclado). */
export function stepDashboardBlockWidth(
  layout: DashboardLayout,
  id: DashboardBlockId,
  direction: -1 | 1,
): DashboardLayout {
  const allowed = DASHBOARD_BLOCK_META[id].widths
  const i = allowed.indexOf(blockWidth(layout, id))
  const next = allowed[i + direction]
  return next ? setDashboardBlockWidth(layout, id, next) : layout
}

export function setDashboardBlockHeight(
  layout: DashboardLayout,
  id: DashboardBlockId,
  next: ChartHeight,
): DashboardLayout {
  if (!DASHBOARD_BLOCK_META[id].heights || blockHeight(layout, id) === next) return layout
  const height = { ...layout.height }
  if (next === 'regular') delete height[id]
  else height[id] = next
  return { ...layout, height }
}

export function stepDashboardBlockHeight(
  layout: DashboardLayout,
  id: DashboardBlockId,
  direction: -1 | 1,
): DashboardLayout {
  const i = CHART_HEIGHTS.indexOf(blockHeight(layout, id))
  const next = CHART_HEIGHTS[i + direction]
  return next ? setDashboardBlockHeight(layout, id, next) : layout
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

export type DashboardCell = { id: DashboardBlockId; width: BlockWidth }

/** Células visíveis na ordem, com a largura de cada uma. */
export function dashboardCells(layout: DashboardLayout): DashboardCell[] {
  return visibleDashboardBlocks(layout).map((id) => ({ id, width: blockWidth(layout, id) }))
}
