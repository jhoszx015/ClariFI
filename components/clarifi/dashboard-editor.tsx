'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, LazyMotion, domMax, m, useReducedMotion } from 'framer-motion'
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  defaultDropAnimationSideEffects,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragMoveEvent,
  type DragStartEvent,
  type DropAnimation,
  type Modifier,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { ArrowDown, ArrowUp, Check, EyeOff, Move, Plus, RotateCcw, UnfoldVertical } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useIsMobile } from '@/hooks/use-mobile'
import {
  CHART_HEIGHTS,
  DASHBOARD_BLOCK_META,
  DASHBOARD_PRESETS,
  HEIGHT_LABEL,
  WIDTH_LABEL,
  applyDashboardPreset,
  blockHeight,
  blockWidth,
  dashboardCells,
  isDefaultDashboardLayout,
  moveDashboardBlock,
  moveDashboardBlockTo,
  nearestBlockWidth,
  setDashboardBlockHeight,
  setDashboardBlockHidden,
  setDashboardBlockWidth,
  stepDashboardBlockHeight,
  stepDashboardBlockWidth,
  visibleDashboardBlocks,
  type BlockWidth,
  type ChartHeight,
  type DashboardBlockId,
  type DashboardLayout,
} from '@/lib/dashboard/dashboard-layout'
import { cn } from '@/lib/utils'
import { playSound } from '@/lib/sound/ui-sounds'

/**
 * Edição do painel no próprio painel. O bloco inteiro é a área de arrasto (o conteúdo fica
 * inerte enquanto edita); as bordas laterais mudam a largura com encaixe em 1/3, 1/2, 2/3 e
 * inteira; "Adicionar bloco" traz de volta o que está fora. Tudo também funciona pelo teclado.
 *
 * A grade usa consulta de contêiner: 6 colunas quando há espaço, 2 numa área média e uma
 * coluna só no celular. Os blocos seguem a ordem salva e quebram linha quando não cabem.
 */

const SPRING = { type: 'spring', stiffness: 520, damping: 42, mass: 0.9 } as const

/** Classes estáticas por largura (o Tailwind precisa ver cada uma escrita por inteiro). */
const SPAN: Record<BlockWidth, string> = {
  2: '@2xl/dash:col-span-1 @4xl/dash:col-span-2',
  3: '@2xl/dash:col-span-1 @4xl/dash:col-span-3',
  4: '@2xl/dash:col-span-2 @4xl/dash:col-span-4',
  6: '@2xl/dash:col-span-2 @4xl/dash:col-span-6',
}

const label = (id: UniqueIdentifier) => DASHBOARD_BLOCK_META[id as DashboardBlockId]?.label ?? 'Bloco'

const ACCESSIBILITY: { screenReaderInstructions: { draggable: string }; announcements: Announcements } = {
  screenReaderInstructions: {
    draggable:
      'Use as setas para mudar a posição do bloco. Shift com seta para a esquerda ou a direita muda a largura; Delete tira o bloco do painel.',
  },
  announcements: {
    onDragStart: ({ active }) => `${label(active.id)} levantado.`,
    onDragOver: ({ active, over }) =>
      over && over.id !== active.id ? `${label(active.id)} no lugar de ${label(over.id)}.` : undefined,
    onDragEnd: ({ active }) => `${label(active.id)} solto.`,
    onDragCancel: ({ active }) => `Movimento de ${label(active.id)} cancelado.`,
  },
}

const DROP_ANIMATION: DropAnimation = {
  duration: 220,
  easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
  sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0' } } }),
}

/**
 * Alvo = o bloco cujo miolo está sob o ponteiro. As bordas não contam: assim um bloco só
 * troca de lugar quando o ponteiro entra de fato no outro, sem vai-e-volta na divisa.
 * Lê a posição visível de cada bloco (inclusive no meio da animação de reflow).
 */
const pointerInBlock: CollisionDetection = ({ active, droppableContainers, pointerCoordinates }) => {
  if (!pointerCoordinates) return []
  const { x, y } = pointerCoordinates
  let hit: UniqueIdentifier | null = null
  for (const container of droppableContainers) {
    const el = container.node.current
    if (!el) continue
    const r = el.getBoundingClientRect()
    if (container.id === active.id) {
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return [{ id: container.id }]
      continue
    }
    const ix = Math.min(r.width * 0.2, 96)
    const iy = Math.min(r.height * 0.25, 72)
    if (x > r.left + ix && x < r.right - ix && y > r.top + iy && y < r.bottom - iy) hit = container.id
  }
  return hit ? [{ id: hit }] : []
}

/** O bloco levantado anda livre, mas sem sair da largura da grade. */
const restrictToGridX: Modifier = ({ transform, draggingNodeRect, containerNodeRect }) => {
  if (!draggingNodeRect || !containerNodeRect) return transform
  const minX = containerNodeRect.left - draggingNodeRect.left
  const maxX = containerNodeRect.right - draggingNodeRect.right
  return { ...transform, x: Math.min(Math.max(transform.x, minX), maxX) }
}

/** Cópia estática do conteúdo para o bloco "levantado" (não monta o componente de novo). */
function cloneForOverlay(content: HTMLElement) {
  const clone = content.cloneNode(true) as HTMLElement
  clone.removeAttribute('data-cell-content')
  clone.removeAttribute('style')
  clone.className = 'h-full'
  return clone
}

const stop = (e: SyntheticEvent) => e.stopPropagation()

const setHtmlFlag = (name: string, on: boolean) => document.documentElement.classList.toggle(name, on)

/** Relógio dos gestos (só é lido dentro de handlers de arrasto, nunca na renderização). */
const gestureClock = () => performance.now()

type GridProps = {
  layout: DashboardLayout
  editing: boolean
  blocks: Record<DashboardBlockId, ReactNode>
  onChange: (layout: DashboardLayout) => void
  /** Abre "Adicionar bloco". */
  onAdd: () => void
}

export function DashboardGrid({ layout, editing, blocks, onChange, onAdd }: GridProps) {
  const reduced = !!useReducedMotion()
  const [draft, setDraftState] = useState<DashboardLayout | null>(null)
  const [activeId, setActiveId] = useState<DashboardBlockId | null>(null)
  const [resizingId, setResizingId] = useState<DashboardBlockId | null>(null)
  const [announce, setAnnounce] = useState('')
  const shown = draft ?? layout
  const cells = dashboardCells(shown)
  const visible = visibleDashboardBlocks(shown)
  const gridRef = useRef<HTMLDivElement>(null)
  const cellRefs = useRef(new Map<DashboardBlockId, HTMLElement>())
  const [overlayClone, setOverlayClone] = useState<HTMLElement | null>(null)
  const lastOver = useRef<UniqueIdentifier | null>(null)
  const lastMoveAt = useRef(0)

  // Versões mais recentes, para os handlers não trabalharem com cópias velhas.
  const layoutRef = useRef(layout)
  const draftRef = useRef<DashboardLayout | null>(null)
  useEffect(() => {
    layoutRef.current = layout
  }, [layout])
  const setDraft = (next: DashboardLayout | null) => {
    draftRef.current = next
    setDraftState(next)
  }

  const sensors = useSensors(
    // Mouse: começa depois de alguns pixels, então um clique simples não arrasta.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Toque: segurar um instante; deslizar antes disso continua rolando a página.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  )

  const say = (id: DashboardBlockId, next: DashboardLayout, extra = '') => {
    const order = visibleDashboardBlocks(next)
    setAnnounce(`${label(id)}: posição ${order.indexOf(id) + 1} de ${order.length}${extra}`)
  }

  const onDragStart = ({ active }: DragStartEvent) => {
    const id = active.id as DashboardBlockId
    const content = cellRefs.current.get(id)?.querySelector<HTMLElement>('[data-cell-content]')
    setOverlayClone(content ? cloneForOverlay(content) : null)
    lastOver.current = null
    lastMoveAt.current = 0
    setDraft(layoutRef.current)
    setActiveId(id)
    setHtmlFlag('dash-dragging', true)
    playSound('pick')
  }

  const onDragMove = ({ active, over }: DragMoveEvent) => {
    if (!over || over.id === active.id) {
      lastOver.current = null
      return
    }
    if (over.id === lastOver.current || !draftRef.current) return
    // Depois de uma troca, espera o reflow começar antes de aceitar outra.
    const now = gestureClock()
    if (now - lastMoveAt.current < 160) return
    lastOver.current = over.id
    lastMoveAt.current = now
    setDraft(moveDashboardBlockTo(draftRef.current, active.id as DashboardBlockId, over.id as DashboardBlockId))
    playSound('tick')
  }

  const finishDrag = (commit: boolean) => {
    const id = activeId
    const next = draftRef.current
    setHtmlFlag('dash-dragging', false)
    setActiveId(null)
    setDraft(null)
    if (!id) return
    if (commit && next && next.order.join() !== layoutRef.current.order.join()) {
      layoutRef.current = next
      onChange(next)
      say(id, next)
      playSound('drop')
    } else {
      playSound(commit ? 'drop' : 'unpop')
    }
  }

  const startResize = (id: DashboardBlockId, edge: 'left' | 'right', e: ReactPointerEvent<HTMLElement>) => {
    const grid = gridRef.current
    if (!grid || e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const handle = e.currentTarget
    try {
      handle.setPointerCapture(e.pointerId)
    } catch {
      // Ponteiro já liberado: o gesto segue pelos eventos do próprio elemento.
    }
    const gap = parseFloat(getComputedStyle(grid).columnGap) || 0
    const unit = (grid.clientWidth + gap) / 6
    const startX = e.clientX
    const base = layoutRef.current
    const startWidth = blockWidth(base, id)
    let current = startWidth

    setDraft(base)
    setResizingId(id)
    setHtmlFlag('dash-resizing', true)
    playSound('pick')

    const onMove = (ev: PointerEvent) => {
      const delta = (ev.clientX - startX) / unit
      const next = nearestBlockWidth(id, startWidth + (edge === 'right' ? delta : -delta))
      if (next === current) return
      current = next
      setDraft(setDashboardBlockWidth(base, id, next))
      playSound('tick')
    }
    const finish = (commit: boolean) => {
      handle.removeEventListener('pointermove', onMove)
      handle.removeEventListener('pointerup', onUp)
      handle.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onKey, true)
      setHtmlFlag('dash-resizing', false)
      setResizingId(null)
      setDraft(null)
      if (commit && current !== startWidth) {
        const next = setDashboardBlockWidth(base, id, current)
        layoutRef.current = next
        onChange(next)
        setAnnounce(`${label(id)}: largura ${WIDTH_LABEL[current]}`)
        playSound('drop')
      } else if (!commit) {
        playSound('unpop')
      }
    }
    const onUp = () => finish(true)
    const onCancel = () => finish(false)
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return
      ev.preventDefault()
      finish(false)
    }
    handle.addEventListener('pointermove', onMove)
    handle.addEventListener('pointerup', onUp)
    handle.addEventListener('pointercancel', onCancel)
    window.addEventListener('keydown', onKey, true)
  }

  // Sair do modo edição no meio de um gesto não deixa marcas no <html>.
  useEffect(() => {
    if (editing) return
    setHtmlFlag('dash-dragging', false)
    setHtmlFlag('dash-resizing', false)
  }, [editing])

  // Atualiza a referência na hora: teclas repetidas rápido não usam o layout anterior.
  const commit = (id: DashboardBlockId, next: DashboardLayout, extra = '') => {
    if (next === layoutRef.current) return false
    layoutRef.current = next
    onChange(next)
    say(id, next, extra)
    return true
  }

  const hide = (id: DashboardBlockId) => {
    const before = layoutRef.current
    if (visibleDashboardBlocks(before).length <= 1) return
    const next = setDashboardBlockHidden(before, id, true)
    layoutRef.current = next
    onChange(next)
    playSound('pop')
    toast(`${label(id)} saiu do painel`, {
      description: 'Para trazer de volta, use “Adicionar bloco”.',
      action: {
        label: 'Desfazer',
        onClick: () => {
          layoutRef.current = before
          onChange(before)
          playSound('unpop')
        },
      },
    })
  }

  const hiddenCount = shown.hidden.length

  return (
    <LazyMotion features={domMax} strict>
      <DndContext
        id="dashboard-grid"
        sensors={sensors}
        collisionDetection={pointerInBlock}
        accessibility={ACCESSIBILITY}
        onDragStart={onDragStart}
        onDragMove={onDragMove}
        onDragEnd={() => finishDrag(true)}
        onDragCancel={() => finishDrag(false)}
      >
        <div className="@container/dash relative">
          {editing ? <ColumnGuide strong={!!activeId || !!resizingId} /> : null}
          <div
            ref={gridRef}
            className={cn(
              'relative grid gap-x-4 gap-y-7 @2xl/dash:grid-cols-2 @4xl/dash:grid-cols-6',
              editing && 'gap-y-12 py-3',
            )}
          >
            {cells.map(({ id, width }) => {
              const meta = DASHBOARD_BLOCK_META[id]
              return (
                <EditableCell
                  key={id}
                  id={id}
                  width={width}
                  height={blockHeight(shown, id)}
                  position={visible.indexOf(id) + 1}
                  total={visible.length}
                  editing={editing}
                  reduced={reduced}
                  lifted={activeId === id}
                  resizing={resizingId === id}
                  canHide={visible.length > 1}
                  registerRef={(el) => {
                    if (el) cellRefs.current.set(id, el)
                    else cellRefs.current.delete(id)
                  }}
                  onHide={() => hide(id)}
                  onMove={(dir) => {
                    if (commit(id, moveDashboardBlock(layoutRef.current, id, dir))) playSound('tick')
                  }}
                  onWidth={(w) => {
                    if (commit(id, setDashboardBlockWidth(layoutRef.current, id, w), `, largura ${WIDTH_LABEL[w]}`))
                      playSound('tick')
                  }}
                  onWidthStep={(dir) => {
                    const next = stepDashboardBlockWidth(layoutRef.current, id, dir)
                    if (commit(id, next, `, largura ${WIDTH_LABEL[blockWidth(next, id)]}`)) playSound('tick')
                  }}
                  onHeight={(h) => {
                    if (!meta.heights) return
                    if (commit(id, setDashboardBlockHeight(layoutRef.current, id, h), `, altura ${HEIGHT_LABEL[h]}`))
                      playSound('tick')
                  }}
                  onHeightStep={(dir) => {
                    if (!meta.heights) return
                    const next = stepDashboardBlockHeight(layoutRef.current, id, dir)
                    if (commit(id, next, `, altura ${HEIGHT_LABEL[blockHeight(next, id)]}`)) playSound('tick')
                  }}
                  onResizeStart={(edge, e) => startResize(id, edge, e)}
                >
                  {blocks[id]}
                </EditableCell>
              )
            })}

            <AnimatePresence initial={false}>
              {editing && hiddenCount > 0 ? (
                <m.button
                  key="add-tile"
                  type="button"
                  layout={reduced ? false : 'position'}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={onAdd}
                  data-ui-sound="off"
                  className={cn(
                    'group flex min-h-36 flex-col items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-ink/40 px-4 text-center outline-none transition-colors',
                    'hover:border-ink hover:bg-ink/[0.03] focus-visible:ring-2 focus-visible:ring-ink/50',
                    '@2xl/dash:col-span-1 @4xl/dash:col-span-2',
                  )}
                >
                  <Plus
                    className="h-5 w-5 text-ink transition-transform duration-200 group-hover:rotate-90"
                    aria-hidden
                  />
                  <span className="text-sm font-medium text-foreground">Adicionar bloco</span>
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
                    {hiddenCount} {hiddenCount === 1 ? 'disponível' : 'disponíveis'}
                  </span>
                </m.button>
              ) : null}
            </AnimatePresence>
          </div>
        </div>

        {typeof document !== 'undefined'
          ? createPortal(
              <DragOverlay
                dropAnimation={reduced ? null : DROP_ANIMATION}
                modifiers={[restrictToGridX]}
                zIndex={60}
              >
                {activeId ? <OverlayCopy clone={overlayClone} /> : null}
              </DragOverlay>,
              document.body,
            )
          : null}
      </DndContext>

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </LazyMotion>
  )
}

function OverlayCopy({ clone }: { clone: HTMLElement | null }) {
  return (
    <div
      aria-hidden
      inert
      className="dash-lift h-full w-full cursor-grabbing overflow-hidden rounded-xl bg-background"
      ref={(el) => {
        if (el && clone && el.firstChild !== clone) el.replaceChildren(clone)
      }}
    />
  )
}

/** Guia de 6 colunas atrás dos blocos (só quando a grade tem 6 colunas). */
function ColumnGuide({ strong }: { strong: boolean }) {
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-0 hidden grid-cols-6 gap-x-4 py-3 transition-opacity duration-200 @4xl/dash:grid',
        strong ? 'opacity-100' : 'opacity-45',
      )}
    >
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="rounded-[6px] border border-dashed border-ink/20 bg-ink/[0.035]" />
      ))}
    </div>
  )
}

type CellProps = {
  id: DashboardBlockId
  width: BlockWidth
  height: ChartHeight
  position: number
  total: number
  editing: boolean
  reduced: boolean
  lifted: boolean
  resizing: boolean
  canHide: boolean
  children: ReactNode
  registerRef: (el: HTMLElement | null) => void
  onHide: () => void
  onMove: (dir: -1 | 1) => void
  onWidth: (w: BlockWidth) => void
  onWidthStep: (dir: -1 | 1) => void
  onHeight: (h: ChartHeight) => void
  onHeightStep: (dir: -1 | 1) => void
  onResizeStart: (edge: 'left' | 'right', e: ReactPointerEvent<HTMLElement>) => void
}

const CHROME =
  'pointer-events-auto absolute flex items-center rounded-[4px] border border-ink/40 bg-background shadow-sm'
const CHIP =
  'flex h-6 items-center justify-center rounded-[3px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink/50'

function EditableCell({
  id,
  width,
  height,
  position,
  total,
  editing,
  reduced,
  lifted,
  resizing,
  canHide,
  children,
  registerRef,
  onHide,
  onMove,
  onWidth,
  onWidthStep,
  onHeight,
  onHeightStep,
  onResizeStart,
}: CellProps) {
  const meta = DASHBOARD_BLOCK_META[id]
  const resizable = meta.widths.length > 1
  const {
    setNodeRef: setDragRef,
    attributes,
    listeners,
  } = useDraggable({ id, disabled: !editing, attributes: { roleDescription: 'bloco do painel' } })
  const { setNodeRef: setDropRef } = useDroppable({ id, disabled: !editing })

  const setRef = useCallback(
    (el: HTMLDivElement | null) => {
      setDragRef(el)
      setDropRef(el)
      registerRef(el)
    },
    [setDragRef, setDropRef, registerRef],
  )

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return
    const key = e.key
    if (e.shiftKey && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      e.preventDefault()
      onWidthStep(key === 'ArrowRight' ? 1 : -1)
    } else if (e.shiftKey && (key === 'ArrowUp' || key === 'ArrowDown')) {
      e.preventDefault()
      onHeightStep(key === 'ArrowDown' ? 1 : -1)
    } else if (key === 'ArrowUp' || key === 'ArrowLeft') {
      e.preventDefault()
      onMove(-1)
    } else if (key === 'ArrowDown' || key === 'ArrowRight') {
      e.preventDefault()
      onMove(1)
    } else if (key === 'Delete' || key === 'Backspace') {
      e.preventDefault()
      if (canHide) onHide()
    }
  }

  const sizeText = `largura ${WIDTH_LABEL[width]}${meta.heights ? `, gráfico ${HEIGHT_LABEL[height]}` : ''}`

  return (
    <m.div
      ref={setRef}
      layout={reduced ? false : 'position'}
      transition={SPRING}
      data-block={id}
      className={cn(
        'group/cell relative min-w-0',
        SPAN[width],
        editing && 'dash-cell select-none outline-none [-webkit-touch-callout:none]',
        resizing && 'z-20',
      )}
      {...(editing
        ? {
            ...attributes,
            ...listeners,
            onKeyDown,
            'aria-label': `${meta.label}, posição ${position} de ${total}, ${sizeText}`,
            'data-ui-sound': 'off',
          }
        : {})}
    >
      <AnimatePresence initial={false}>
        {editing ? (
          <m.div
            key="frame"
            className="pointer-events-none absolute -inset-2 z-10 rounded-[10px]"
            initial={{ opacity: 0, scale: 1.015 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.015 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <div
              className={cn(
                'absolute inset-0 rounded-[10px] border transition-colors duration-200',
                lifted
                  ? 'border-dashed border-ink bg-ink/[0.05]'
                  : resizing
                    ? 'border-solid border-ink'
                    : 'border-dashed border-ink/45 group-hover/cell:border-ink/80 group-focus-visible/cell:border-solid group-focus-visible/cell:border-ink',
              )}
            />

            {/* Etiqueta de registro: número, nome e largura */}
            <div
              className={cn(CHROME, '-top-3.5 left-3 max-w-[calc(100%-6rem)] gap-1.5 px-2', lifted && 'opacity-0')}
              aria-hidden
            >
              <Move className="h-3 w-3 shrink-0 text-ink" aria-hidden />
              <span className="truncate font-mono text-[10.5px] uppercase tracking-[0.12em] text-foreground">
                <span className="tabular-nums text-ink">{String(position).padStart(2, '0')}</span>
                <span className="mx-1.5 text-muted-foreground">·</span>
                {meta.label}
              </span>
            </div>

            {/* Mover (só numa coluna) e tirar do painel */}
            <div
              className={cn(CHROME, '-top-3.5 right-3 gap-0.5 p-0.5', lifted && 'opacity-0')}
              onMouseDown={stop}
              onTouchStart={stop}
            >
              <button
                type="button"
                onClick={() => onMove(-1)}
                disabled={position === 1}
                className={cn(CHIP, 'w-6 text-muted-foreground hover:bg-ink/10 hover:text-foreground disabled:opacity-30 @2xl/dash:hidden')}
                aria-label={`Subir ${meta.label}`}
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => onMove(1)}
                disabled={position === total}
                className={cn(CHIP, 'w-6 text-muted-foreground hover:bg-ink/10 hover:text-foreground disabled:opacity-30 @2xl/dash:hidden')}
                aria-label={`Descer ${meta.label}`}
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden />
              </button>
              <button
                type="button"
                onClick={onHide}
                disabled={!canHide}
                className={cn(CHIP, 'w-6 text-muted-foreground hover:bg-signal/10 hover:text-signal disabled:opacity-30')}
                aria-label={`Tirar ${meta.label} do painel`}
                title="Tirar do painel"
              >
                <EyeOff className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>

            {/* Largura (com 6 colunas) e altura do gráfico */}
            {resizable || meta.heights ? (
              <div
                className={cn(
                  CHROME,
                  '-bottom-3.5 left-1/2 -translate-x-1/2 gap-0.5 p-0.5',
                  !meta.heights && 'hidden @4xl/dash:flex',
                  lifted && 'opacity-0',
                )}
                onMouseDown={stop}
                onTouchStart={stop}
              >
                {resizable ? (
                  <div role="radiogroup" aria-label={`Largura de ${meta.label}`} className="hidden items-center gap-0.5 @4xl/dash:flex">
                    {meta.widths.map((w) => (
                      <button
                        key={w}
                        type="button"
                        role="radio"
                        aria-checked={w === width}
                        aria-label={w === 6 ? 'Largura inteira' : `Largura ${WIDTH_LABEL[w]}`}
                        onClick={() => onWidth(w)}
                        className={cn(
                          CHIP,
                          'min-w-7 px-1 font-mono text-[10px] tabular-nums',
                          w === width ? 'bg-ink text-white dark:text-background' : 'text-muted-foreground hover:bg-ink/10 hover:text-foreground',
                        )}
                      >
                        {w === 6 ? '1/1' : WIDTH_LABEL[w]}
                      </button>
                    ))}
                  </div>
                ) : null}
                {resizable && meta.heights ? <span className="mx-0.5 hidden h-4 w-px bg-border @4xl/dash:block" aria-hidden /> : null}
                {meta.heights ? (
                  <button
                    type="button"
                    onClick={() => onHeight(CHART_HEIGHTS[(CHART_HEIGHTS.indexOf(height) + 1) % CHART_HEIGHTS.length])}
                    className={cn(CHIP, 'gap-1 px-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground hover:bg-ink/10 hover:text-foreground')}
                    aria-label={`Altura do gráfico: ${HEIGHT_LABEL[height]}. Mudar`}
                    title="Altura do gráfico"
                  >
                    <UnfoldVertical className="h-3.5 w-3.5" aria-hidden />
                    {HEIGHT_LABEL[height]}
                  </button>
                ) : null}
              </div>
            ) : null}

            {/* Bordas de largura: puxar para fora aumenta, para dentro diminui */}
            {resizable
              ? (['left', 'right'] as const).map((edge) => (
                  <div
                    key={edge}
                    aria-hidden
                    onPointerDown={(e) => onResizeStart(edge, e)}
                    onMouseDown={stop}
                    onTouchStart={stop}
                    className={cn(
                      'dash-resize pointer-events-auto absolute top-1/2 hidden h-12 w-4 -translate-y-1/2 touch-none items-center justify-center @4xl/dash:flex',
                      edge === 'left' ? '-left-2' : '-right-2',
                      lifted && 'invisible',
                    )}
                  >
                    <span
                      className={cn(
                        'h-9 w-[5px] rounded-full border border-ink/60 bg-background transition-[background-color,height,opacity] duration-150',
                        resizing
                          ? 'h-11 bg-ink opacity-100'
                          : 'opacity-60 group-hover/cell:opacity-100 group-focus-visible/cell:opacity-100',
                      )}
                    />
                  </div>
                ))
              : null}

            {resizing ? (
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[4px] bg-ink px-2.5 py-1 font-mono text-xs tabular-nums text-white shadow-lg dark:text-background">
                {width === 6 ? 'inteira' : WIDTH_LABEL[width]}
              </div>
            ) : null}
          </m.div>
        ) : null}
      </AnimatePresence>

      <div
        data-cell-content
        className={cn(
          'h-full transition-[opacity,filter,transform] duration-200',
          editing && 'pointer-events-none',
          editing && !lifted && 'scale-[0.985] opacity-90 saturate-[0.85]',
          lifted && 'opacity-20 saturate-0',
        )}
        inert={editing}
      >
        {children}
      </div>
    </m.div>
  )
}

type SheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  layout: DashboardLayout
  blocks: Record<DashboardBlockId, ReactNode>
  onChange: (layout: DashboardLayout) => void
}

/** "Adicionar bloco": os blocos fora do painel, com uma prévia real de cada um. */
export function AddBlockSheet({ open, onOpenChange, layout, blocks, onChange }: SheetProps) {
  const isMobile = useIsMobile()
  const reduced = useReducedMotion()
  const lastAdded = useRef<DashboardBlockId | null>(null)
  const hidden = layout.hidden

  const add = (id: DashboardBlockId) => {
    onChange(setDashboardBlockHidden(layout, id, false))
    lastAdded.current = id
    playSound('unpop')
  }

  // Ao fechar, leva até o último bloco adicionado e marca onde ele entrou.
  const reveal = () => {
    const id = lastAdded.current
    lastAdded.current = null
    if (!id) return
    window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-block="${id}"]`)
      if (!el) return
      el.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' })
      el.classList.remove('dash-reveal')
      void el.offsetWidth
      el.classList.add('dash-reveal')
      window.setTimeout(() => el.classList.remove('dash-reveal'), 1600)
    }, 280)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) reveal()
      }}
    >
      <SheetContent
        side={isMobile ? 'bottom' : 'right'}
        className={cn('gap-0 p-0', isMobile ? 'max-h-[85dvh] rounded-t-xl' : 'w-full sm:max-w-md')}
      >
        <SheetHeader className="border-b border-border/70 p-5 pr-12">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
            {hidden.length} {hidden.length === 1 ? 'bloco fora do painel' : 'blocos fora do painel'}
          </p>
          <SheetTitle className="font-display text-2xl font-normal tracking-[-0.01em]">Adicionar bloco</SheetTitle>
          <SheetDescription>O bloco entra no fim do painel. Depois é só arrastar para onde quiser.</SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {hidden.length === 0 ? (
            <p className="rounded-[10px] border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Todos os blocos já estão no painel.
            </p>
          ) : (
            <LazyMotion features={domMax} strict>
              <ul className="space-y-4">
                <AnimatePresence initial={false}>
                  {hidden.map((id) => {
                    const meta = DASHBOARD_BLOCK_META[id]
                    return (
                      <m.li
                        key={id}
                        layout={reduced ? false : 'position'}
                        exit={{ opacity: 0, scale: 0.97 }}
                        transition={{ duration: 0.18 }}
                        className="overflow-hidden rounded-[10px] border border-border/70 bg-card"
                      >
                        <div
                          className="relative h-40 overflow-hidden border-b border-border/60 bg-muted/40"
                          aria-hidden
                          inert
                        >
                          <div className="pointer-events-none absolute left-3 top-3 w-[calc((100%-1.5rem)*2)] origin-top-left scale-50">
                            {blocks[id]}
                          </div>
                          <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-card to-transparent" />
                        </div>
                        <div className="flex items-center gap-3 p-3 pl-4">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-foreground">{meta.label}</p>
                            <p className="text-xs text-muted-foreground">{meta.description}</p>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => add(id)}
                            data-ui-sound="off"
                            className="shrink-0 gap-1.5"
                            aria-label={`Adicionar ${meta.label}`}
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden />
                            Adicionar
                          </Button>
                        </div>
                      </m.li>
                    )
                  })}
                </AnimatePresence>
              </ul>
            </LazyMotion>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

type BarProps = {
  layout: DashboardLayout
  onChange: (layout: DashboardLayout) => void
  onReset: () => void
  onDone: () => void
  onAdd: () => void
  /** "Adicionar bloco" aberto: o Esc fecha a gaveta, não o modo edição. */
  addOpen: boolean
}

/** Barra flutuante do modo edição: modelos prontos, adicionar, restaurar e concluir. */
export function DashboardEditBar({ layout, onChange, onReset, onDone, onAdd, addOpen }: BarProps) {
  const visible = visibleDashboardBlocks(layout).join(',')
  const custom = Object.keys(layout.width).length > 0 || Object.keys(layout.height).length > 0
  const activePreset = custom
    ? undefined
    : DASHBOARD_PRESETS.find((p) => visibleDashboardBlocks(applyDashboardPreset(p.id)).join(',') === visible)?.id

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || addOpen) return
      const html = document.documentElement.classList
      if (html.contains('dash-dragging') || html.contains('dash-resizing')) return
      // Esc com um diálogo ou menu aberto (assistente, conta, formulários) fecha só ele.
      const inLayer = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'
      if (e.target instanceof Element && e.target.closest(inLayer)) return
      if (document.querySelector('[role="dialog"]:not([aria-hidden="true"]), [role="alertdialog"], [role="menu"]')) return
      onDone()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDone, addOpen])

  return (
    <LazyMotion features={domMax} strict>
      <m.div
        role="toolbar"
        aria-label="Edição do painel"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="fixed inset-x-3 bottom-4 z-40 mx-auto flex max-w-max flex-wrap items-center justify-center gap-1.5 rounded-[8px] bg-foreground p-1.5 text-background shadow-[0_20px_50px_-20px_rgb(0_0_0/0.6)] sm:flex-nowrap"
      >
        <span className="hidden px-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-background/60 lg:inline">
          Editando
        </span>
        <div className="flex items-center rounded-[5px] bg-background/10 p-0.5" role="group" aria-label="Modelos prontos">
          {DASHBOARD_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                onChange(applyDashboardPreset(p.id))
                playSound('tick')
              }}
              aria-pressed={activePreset === p.id}
              title={p.description}
              className={cn(
                'relative rounded-[4px] px-2.5 py-1.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-background/50',
                activePreset === p.id ? 'text-foreground' : 'text-background/75 hover:text-background',
              )}
            >
              {activePreset === p.id ? (
                <m.span
                  layoutId="dash-preset-pill"
                  className="absolute inset-0 rounded-[4px] bg-background"
                  transition={SPRING}
                />
              ) : null}
              <span className="relative">{p.label}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="flex items-center gap-1.5 rounded-[4px] px-2.5 py-1.5 text-xs text-background/85 outline-none transition-colors hover:text-background focus-visible:ring-2 focus-visible:ring-background/50"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          <span className="max-sm:sr-only">Adicionar bloco</span>
          {layout.hidden.length > 0 ? (
            <span className="rounded-[3px] bg-background/15 px-1 font-mono text-[10px] tabular-nums">
              {layout.hidden.length}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          onClick={onReset}
          disabled={isDefaultDashboardLayout(layout)}
          className="flex items-center gap-1.5 rounded-[4px] px-2.5 py-1.5 text-xs text-background/75 outline-none transition-colors hover:text-background focus-visible:ring-2 focus-visible:ring-background/50 disabled:opacity-35"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          <span className="max-sm:sr-only">Restaurar</span>
        </button>
        <Button
          type="button"
          size="sm"
          onClick={onDone}
          className="h-8 gap-1.5 rounded-[4px] bg-background text-foreground hover:bg-background/90"
        >
          <Check className="h-3.5 w-3.5" aria-hidden />
          Concluir
        </Button>
      </m.div>
    </LazyMotion>
  )
}
