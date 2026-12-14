'use client'

import { ArrowDown, ArrowUp, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import {
  DASHBOARD_BLOCKS,
  isDefaultDashboardLayout,
  moveDashboardBlock,
  setDashboardBlockHidden,
  type DashboardBlockId,
  type DashboardLayout,
} from '@/lib/dashboard/dashboard-layout'
import { cn } from '@/lib/utils'

const META = Object.fromEntries(DASHBOARD_BLOCKS.map((b) => [b.id, b])) as Record<
  DashboardBlockId,
  (typeof DASHBOARD_BLOCKS)[number]
>

type Props = {
  layout: DashboardLayout
  onChange: (layout: DashboardLayout) => void
  onReset: () => void
}

/** Editor do painel: liga/desliga cada bloco e muda a ordem com setas (funciona no teclado e no toque). */
export function DashboardCustomizeSheet({ layout, onChange, onReset }: Props) {
  const visible = layout.order.filter((id) => !layout.hidden.includes(id))
  const hiddenCount = layout.hidden.length

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <SlidersHorizontal className="h-4 w-4" aria-hidden />
          Personalizar painel
        </Button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader className="border-b border-border/60">
          <SheetTitle className="font-display text-2xl font-normal tracking-[-0.01em]">
            Personalizar painel
          </SheetTitle>
          <SheetDescription>
            Escolha o que aparece na página inicial e em que ordem. Fica salvo neste navegador, só para a sua conta.
          </SheetDescription>
        </SheetHeader>

        <ol className="min-h-0 flex-1 overflow-y-auto px-4 py-2" aria-label="Blocos do painel">
          {layout.order.map((id) => {
            const meta = META[id]
            const isHidden = layout.hidden.includes(id)
            const pos = visible.indexOf(id)
            const switchId = `dash-block-${id}`
            return (
              <li
                key={id}
                className={cn(
                  'flex items-center gap-3 border-b border-border/50 py-3 transition-opacity duration-200 last:border-b-0',
                  isHidden && 'opacity-55',
                )}
              >
                <span className="w-5 shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                  {isHidden ? '—' : String(pos + 1).padStart(2, '0')}
                </span>
                <label htmlFor={switchId} className="min-w-0 flex-1 cursor-pointer">
                  <span className="block text-sm font-medium text-foreground">{meta.label}</span>
                  <span className="block text-xs leading-snug text-muted-foreground">{meta.description}</span>
                </label>
                <div className="flex shrink-0 items-center gap-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    disabled={isHidden || pos <= 0}
                    onClick={() => onChange(moveDashboardBlock(layout, id, -1))}
                    aria-label={`Subir ${meta.label}`}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    disabled={isHidden || pos === visible.length - 1}
                    onClick={() => onChange(moveDashboardBlock(layout, id, 1))}
                    aria-label={`Descer ${meta.label}`}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                </div>
                <Switch
                  id={switchId}
                  checked={!isHidden}
                  disabled={!isHidden && visible.length === 1}
                  onCheckedChange={(on) => onChange(setDashboardBlockHidden(layout, id, !on))}
                  aria-label={`Mostrar ${meta.label}`}
                />
              </li>
            )
          })}
        </ol>

        <SheetFooter className="flex-row items-center justify-between border-t border-border/60">
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {hiddenCount === 0
              ? 'Todos os blocos visíveis'
              : `${hiddenCount} ${hiddenCount === 1 ? 'bloco escondido' : 'blocos escondidos'}`}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="gap-2"
            disabled={isDefaultDashboardLayout(layout)}
            onClick={onReset}
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
            Restaurar padrão
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
