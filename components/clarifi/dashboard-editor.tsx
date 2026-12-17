'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, LazyMotion, domMax, m, useDragControls, useReducedMotion } from 'framer-motion'
import { Check, Columns2, EyeOff, GripVertical, Plus, RectangleHorizontal, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  DASHBOARD_BLOCK_META,
  DASHBOARD_PRESETS,
  applyDashboardPreset,
  blockSize,
  dashboardCells,
  isDefaultDashboardLayout,
  moveDashboardBlock,
  moveDashboardBlockTo,
  setDashboardBlockHidden,
  toggleDashboardBlockSize,
  visibleDashboardBlocks,
  type DashboardBlockId,
  type DashboardLayout,
} from '@/lib/dashboard/dashboard-layout'
import { cn } from '@/lib/utils'
import { playSound } from '@/lib/sound/ui-sounds'

/**
 * Edição do painel no próprio painel: cada bloco ganha uma moldura de registro com alça
 * de arrasto, largura e "esconder". Os blocos escondidos ficam numa bandeja logo abaixo,
 * e uma barra flutuante traz os modelos prontos, restaurar e concluir.
 */

const SPRING = { type: 'spring', stiffness: 520, damping: 42, mass: 0.9 } as const

type GridProps = {
  layout: DashboardLayout
  editing: boolean
  blocks: Record<DashboardBlockId, ReactNode>
  onChange: (layout: DashboardLayout) => void
}

export function DashboardGrid({ layout, editing, blocks, onChange }: GridProps) {
  const reduced = useReducedMotion()
  const cells = dashboardCells(layout)
  const visible = visibleDashboardBlocks(layout)
  const cellRefs = useRef(new Map<DashboardBlockId, HTMLDivElement>())
  const lastTarget = useRef<DashboardBlockId | null>(null)
  const [announce, setAnnounce] = useState('')

  // O layout mais recente, para o arrasto não trabalhar com uma cópia velha.
  const layoutRef = useRef(layout)
  useEffect(() => {
    layoutRef.current = layout
  }, [layout])

  const onDragMove = useCallback(
    (id: DashboardBlockId, x: number, y: number) => {
      for (const [other, el] of cellRefs.current) {
        if (other === id) continue
        const r = el.getBoundingClientRect()
        // Só troca quando o ponteiro chega ao miolo do outro bloco: evita vai-e-volta.
        const insetX = r.width * 0.22
        const insetY = Math.min(r.height * 0.3, 80)
        if (x > r.left + insetX && x < r.right - insetX && y > r.top + insetY && y < r.bottom - insetY) {
          if (lastTarget.current !== other) {
            lastTarget.current = other
            playSound('tick')
            onChange(moveDashboardBlockTo(layoutRef.current, id, other))
          }
          return
        }
      }
      lastTarget.current = null
    },
    [onChange],
  )

  const hide = (id: DashboardBlockId) => {
    const before = layoutRef.current
    if (visibleDashboardBlocks(before).length <= 1) return
    onChange(setDashboardBlockHidden(before, id, true))
    playSound('pop')
    toast(`${DASHBOARD_BLOCK_META[id].label} foi para a bandeja`, {
      action: {
        label: 'Desfazer',
        onClick: () => {
          onChange(before)
          playSound('unpop')
        },
      },
    })
  }

  const moveByKey = (id: DashboardBlockId, dir: -1 | 1) => {
    const next = moveDashboardBlock(layoutRef.current, id, dir)
    if (next === layoutRef.current) return
    onChange(next)
    playSound('tick')
    const pos = visibleDashboardBlocks(next).indexOf(id) + 1
    setAnnounce(`${DASHBOARD_BLOCK_META[id].label}: posição ${pos} de ${visible.length}`)
  }

  return (
    <LazyMotion features={domMax} strict>
      <div className={cn('grid gap-x-4 gap-y-7 lg:grid-cols-2', editing && 'gap-y-9 pt-2')}>
        {cells.map(({ id, span }) => (
          <EditableCell
            key={id}
            id={id}
            span={span}
            position={visible.indexOf(id) + 1}
            editing={editing}
            reduced={!!reduced}
            canHide={visible.length > 1}
            size={blockSize(layout, id)}
            registerRef={(el) => {
              if (el) cellRefs.current.set(id, el)
              else cellRefs.current.delete(id)
            }}
            onDragMove={onDragMove}
            onDragEnd={() => {
              lastTarget.current = null
            }}
            onHide={() => hide(id)}
            onToggleSize={() => {
              onChange(toggleDashboardBlockSize(layoutRef.current, id))
              playSound('tick')
            }}
            onMoveKey={(dir) => moveByKey(id, dir)}
          >
            {blocks[id]}
          </EditableCell>
        ))}
      </div>

      <AnimatePresence initial={false}>
        {editing ? <HiddenTray layout={layout} onChange={onChange} key="tray" /> : null}
      </AnimatePresence>

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </LazyMotion>
  )
}

type CellProps = {
  id: DashboardBlockId
  span: 1 | 2
  position: number
  editing: boolean
  reduced: boolean
  canHide: boolean
  size: 'half' | 'full'
  children: ReactNode
  registerRef: (el: HTMLDivElement | null) => void
  onDragMove: (id: DashboardBlockId, x: number, y: number) => void
  onDragEnd: () => void
  onHide: () => void
  onToggleSize: () => void
  onMoveKey: (dir: -1 | 1) => void
}

function EditableCell({
  id,
  span,
  position,
  editing,
  reduced,
  canHide,
  size,
  children,
  registerRef,
  onDragMove,
  onDragEnd,
  onHide,
  onToggleSize,
  onMoveKey,
}: CellProps) {
  const controls = useDragControls()
  const meta = DASHBOARD_BLOCK_META[id]
  const [dragging, setDragging] = useState(false)

  return (
    <m.div
      ref={registerRef}
      layout={reduced ? false : 'position'}
      transition={SPRING}
      drag={editing}
      dragListener={false}
      dragControls={controls}
      dragSnapToOrigin
      dragElastic={0.08}
      dragMomentum={false}
      onDragStart={() => {
        setDragging(true)
        playSound('pick')
      }}
      onDrag={(e) => {
        const p = e as PointerEvent
        onDragMove(id, p.clientX, p.clientY)
      }}
      onDragEnd={() => {
        setDragging(false)
        playSound('drop')
        onDragEnd()
      }}
      className={cn('relative min-w-0', span === 2 ? 'lg:col-span-2' : 'lg:col-span-1', dragging && 'z-30')}
      data-block={id}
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
                'absolute inset-0 rounded-[10px] border border-dashed transition-colors duration-200',
                dragging ? 'border-ink bg-ink/[0.04] shadow-[0_24px_60px_-28px_rgb(0_0_0/0.45)]' : 'border-ink/45',
              )}
            />
            {/* Etiqueta de registro com a alça de arrasto */}
            <div className="pointer-events-auto absolute -top-3.5 left-3 flex items-center gap-1 rounded-[4px] border border-ink/40 bg-background pl-0.5 pr-2 shadow-sm">
              <button
                type="button"
                className={cn(
                  'flex h-6 w-6 touch-none items-center justify-center rounded-[3px] text-ink outline-none',
                  'hover:bg-ink/10 focus-visible:ring-2 focus-visible:ring-ink/50',
                  dragging ? 'cursor-grabbing' : 'cursor-grab',
                )}
                onPointerDown={(e) => {
                  e.preventDefault()
                  controls.start(e)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                    e.preventDefault()
                    onMoveKey(-1)
                  } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                    e.preventDefault()
                    onMoveKey(1)
                  }
                }}
                aria-label={`Mover ${meta.label}. Use as setas para mudar a posição.`}
              >
                <GripVertical className="h-3.5 w-3.5" aria-hidden />
              </button>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-foreground">
                <span className="tabular-nums text-ink">{String(position).padStart(2, '0')}</span>
                <span className="mx-1.5 text-muted-foreground">·</span>
                {meta.label}
              </span>
            </div>
            <div className="pointer-events-auto absolute -top-3.5 right-3 flex items-center gap-0.5 rounded-[4px] border border-ink/40 bg-background p-0.5 shadow-sm">
              {meta.resizable ? (
                <button
                  type="button"
                  onClick={onToggleSize}
                  className="flex h-6 items-center gap-1 rounded-[3px] px-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground outline-none hover:bg-ink/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ink/50"
                  aria-label={size === 'half' ? `Deixar ${meta.label} na largura inteira` : `Deixar ${meta.label} em meia largura`}
                >
                  {size === 'half' ? (
                    <RectangleHorizontal className="h-3.5 w-3.5" aria-hidden />
                  ) : (
                    <Columns2 className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {size === 'half' ? '½' : '1/1'}
                </button>
              ) : null}
              <button
                type="button"
                onClick={onHide}
                disabled={!canHide}
                className="flex h-6 w-6 items-center justify-center rounded-[3px] text-muted-foreground outline-none hover:bg-signal/10 hover:text-signal focus-visible:ring-2 focus-visible:ring-ink/50 disabled:opacity-30"
                aria-label={`Esconder ${meta.label}`}
              >
                <EyeOff className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>
          </m.div>
        ) : null}
      </AnimatePresence>

      <m.div
        animate={editing && !reduced ? { scale: dragging ? 1.01 : 0.985 } : { scale: 1 }}
        transition={SPRING}
        className={cn(
          'h-full transition-[opacity,filter] duration-200',
          editing && 'pointer-events-none select-none opacity-[0.88] saturate-[0.85]',
        )}
        inert={editing}
      >
        {children}
      </m.div>
    </m.div>
  )
}

function HiddenTray({ layout, onChange }: { layout: DashboardLayout; onChange: (l: DashboardLayout) => void }) {
  const hidden = layout.hidden
  return (
    <m.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="mt-9 rounded-[10px] border border-dashed border-foreground/25 p-4"
      aria-label="Blocos escondidos"
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
          Bandeja · {hidden.length} {hidden.length === 1 ? 'bloco escondido' : 'blocos escondidos'}
        </p>
      </div>
      {hidden.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Esconda um bloco pelo ícone de olho; ele fica guardado aqui para voltar quando quiser.
        </p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          <AnimatePresence initial={false}>
            {hidden.map((id) => (
              <m.li
                key={id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={SPRING}
              >
                <button
                  type="button"
                  onClick={() => {
                    onChange(setDashboardBlockHidden(layout, id, false))
                    playSound('unpop')
                  }}
                  className="group flex items-center gap-2 rounded-[4px] border border-foreground/15 bg-card px-3 py-2 text-left outline-none transition-colors hover:border-ink/50 focus-visible:ring-2 focus-visible:ring-ink/50"
                >
                  <Plus className="h-3.5 w-3.5 text-ink transition-transform duration-200 group-hover:rotate-90" aria-hidden />
                  <span>
                    <span className="block text-sm font-medium text-foreground">{DASHBOARD_BLOCK_META[id].label}</span>
                    <span className="block text-xs text-muted-foreground">{DASHBOARD_BLOCK_META[id].description}</span>
                  </span>
                </button>
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </m.section>
  )
}

type BarProps = {
  layout: DashboardLayout
  onChange: (layout: DashboardLayout) => void
  onReset: () => void
  onDone: () => void
}

/** Barra flutuante do modo edição: modelos prontos, restaurar e concluir. */
export function DashboardEditBar({ layout, onChange, onReset, onDone }: BarProps) {
  const visible = visibleDashboardBlocks(layout).join(',')
  const activePreset = DASHBOARD_PRESETS.find((p) => {
    const preset = applyDashboardPreset(p.id)
    return visibleDashboardBlocks(preset).join(',') === visible && Object.keys(layout.size).length === 0
  })?.id

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDone()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDone])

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
        <span className="hidden px-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-background/60 md:inline">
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
          onClick={onReset}
          disabled={isDefaultDashboardLayout(layout)}
          className="flex items-center gap-1.5 rounded-[4px] px-2.5 py-1.5 text-xs text-background/75 outline-none transition-colors hover:text-background focus-visible:ring-2 focus-visible:ring-background/50 disabled:opacity-35"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          Restaurar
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
