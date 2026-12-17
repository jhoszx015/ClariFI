'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import { usePathname } from 'next/navigation'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  DASHBOARD_TOUR_FINISH,
  DASHBOARD_TOUR_INTRO,
  DASHBOARD_TOUR_SKIPPED,
  DASHBOARD_TOUR_STEPS,
  type DashboardTourStep,
} from '@/lib/dashboard/dashboard-tour-steps'
import {
  TOUR_COACH_ESTIMATE_H,
  clipRect,
  computeCoachLayout,
  lerpRect,
  padRect,
  spotlightScrollDelta,
  type TourRect,
  type TourViewport,
} from '@/lib/dashboard/dashboard-tour-layout'

type DashboardProductTourProps = {
  userName?: string
  /** Concluído ou pulado: quem chama marca o tutorial como visto. */
  onComplete: () => void
}

type Phase = 'intro' | 'steps' | 'finish'

const STEPS = DASHBOARD_TOUR_STEPS
const TOTAL = STEPS.length
/** Tempo do destaque deslizando de um alvo para o outro. */
const GLIDE_MS = 360
/** Limite para seguir um alvo que ainda está rolando até o lugar. */
const SETTLE_MS = 1000
/** Pausa entre a pessoa fazer a ação do passo prático e o tutorial seguir. */
const ACTION_ADVANCE_MS = 1300
const FIND_RETRIES = 15

const clock = () => performance.now()
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

function queryTourTarget(name: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-tour="${name}"]`)
}

function isShown(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  return r.width > 1 && r.height > 1
}

/** Alvo do passo; cai no alternativo quando o principal não está na tela (menu fechado no celular). */
function findTarget(step: DashboardTourStep): { el: HTMLElement; fallback: boolean } | null {
  const main = queryTourTarget(step.target)
  if (main && isShown(main)) return { el: main, fallback: false }
  if (step.fallbackTarget) {
    const alt = queryTourTarget(step.fallbackTarget)
    if (alt && isShown(alt)) return { el: alt, fallback: true }
  }
  return null
}

function viewportNow(): TourViewport {
  return { w: window.innerWidth, h: window.innerHeight }
}

function spotFor(el: HTMLElement, step: DashboardTourStep, vp: TourViewport): TourRect {
  const r = el.getBoundingClientRect()
  return clipRect(padRect({ top: r.top, left: r.left, width: r.width, height: r.height }, step.spotlightPad ?? 4), vp)
}

function sameRect(a: TourRect, b: TourRect) {
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  )
}

function scroller(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-dashboard-scroll]')
}

function tabbables(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]'),
  ).filter((el) => el.tabIndex >= 0 && !el.hasAttribute('disabled') && isShown(el))
}

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)'
function subscribeReduced(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}
function subscribeResize(onChange: () => void) {
  window.addEventListener('resize', onChange, { passive: true })
  return () => window.removeEventListener('resize', onChange)
}
const subscribeNothing = () => () => {}

function useReducedMotion(): boolean {
  return React.useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED_QUERY).matches,
    () => false,
  )
}

function useViewport(): TourViewport {
  const key = React.useSyncExternalStore(
    subscribeResize,
    () => `${window.innerWidth}x${window.innerHeight}`,
    () => '0x0',
  )
  return React.useMemo(() => {
    const [w, h] = key.split('x').map(Number)
    return { w, h }
  }, [key])
}

function rectStyle(rect: TourRect): React.CSSProperties {
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
}

/** Escurece a tela inteira, menos o destaque. */
function TourScrim({ spot, viewport }: { spot: TourRect; viewport: TourViewport }) {
  const maskId = `tour-mask-${React.useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  if (viewport.w <= 0 || viewport.h <= 0) return null
  return (
    <svg
      className="pointer-events-none fixed inset-0 z-[261] h-full w-full"
      viewBox={`0 0 ${viewport.w} ${viewport.h}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <mask id={maskId}>
          <rect x={0} y={0} width={viewport.w} height={viewport.h} fill="white" />
          <rect x={spot.left} y={spot.top} width={spot.width} height={spot.height} rx={12} fill="black" />
        </mask>
      </defs>
      <rect
        x={0}
        y={0}
        width={viewport.w}
        height={viewport.h}
        className="dashboard-tour-scrim-fill"
        mask={`url(#${maskId})`}
      />
    </svg>
  )
}

/** Bloqueia cliques fora do cartão. Num passo prático, deixa o destaque livre para a pessoa usar. */
function ClickShield({ spot, viewport, open }: { spot: TourRect; viewport: TourViewport; open: boolean }) {
  if (!open) return <div className="pointer-events-auto absolute inset-0 z-[261]" aria-hidden />
  const right = spot.left + spot.width
  const bottom = spot.top + spot.height
  const parts: TourRect[] = [
    { top: 0, left: 0, width: viewport.w, height: spot.top },
    { top: bottom, left: 0, width: viewport.w, height: Math.max(0, viewport.h - bottom) },
    { top: spot.top, left: 0, width: spot.left, height: spot.height },
    { top: spot.top, left: right, width: Math.max(0, viewport.w - right), height: spot.height },
  ]
  return (
    <>
      {parts.map((p, i) => (
        <div key={i} className="pointer-events-auto fixed z-[261]" style={rectStyle(p)} aria-hidden />
      ))}
    </>
  )
}

function TourProgress({ done }: { done: number }) {
  return (
    <div className="flex gap-1" aria-hidden>
      {STEPS.map((s, i) => (
        <span
          key={s.id}
          className={cn(
            'h-[3px] flex-1 rounded-full transition-colors duration-300 motion-reduce:transition-none',
            i < done ? 'bg-primary' : 'bg-muted',
          )}
        />
      ))}
    </div>
  )
}

function KeyHint() {
  return (
    <p className="hidden font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground/80 pointer-fine:block">
      ← → navegar · Esc pular
    </p>
  )
}

/**
 * Tutorial do painel: um giro curto com destaque no elemento de cada passo.
 * Montado pelo layout só enquanto o tutorial não foi visto (ou quando a pessoa pede para rever).
 */
export function DashboardProductTour({ userName, onComplete }: DashboardProductTourProps) {
  const pathname = usePathname()
  const reduced = useReducedMotion()
  const viewport = useViewport()
  const mounted = React.useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  )

  const [phase, setPhase] = React.useState<Phase>('intro')
  const [index, setIndex] = React.useState(0)
  const [spot, setSpot] = React.useState<TourRect | null>(null)
  /** Onde o destaque vai parar depois da rolagem: decide o lado do cartão sem ele pular no meio. */
  const [dockSpot, setDockSpot] = React.useState<TourRect | null>(null)
  const [targetEl, setTargetEl] = React.useState<HTMLElement | null>(null)
  const [usedFallback, setUsedFallback] = React.useState(false)
  const [actionDone, setActionDone] = React.useState(false)
  const [coachHeight, setCoachHeight] = React.useState(TOUR_COACH_ESTIMATE_H)

  const cardRef = React.useRef<HTMLDivElement | null>(null)
  const primaryRef = React.useRef<HTMLButtonElement | null>(null)
  const spotRef = React.useRef<TourRect | null>(null)
  const frameRef = React.useRef<number | null>(null)
  const titleId = React.useId()
  const bodyId = React.useId()

  const active = mounted && (pathname === '/dashboard' || pathname === '/dashboard/')
  const step = phase === 'steps' ? STEPS[index] : null
  const firstName = (userName?.trim().split(/\s+/)[0] || '').replace(/[!.]+$/, '')

  const cancelFrame = React.useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
  }, [])

  /** Desliza o destaque até o alvo e o acompanha enquanto ele rola até o lugar. */
  const glideTo = React.useCallback(
    (el: HTMLElement, target: DashboardTourStep, animate: boolean) => {
      cancelFrame()
      const from = spotRef.current
      const start = clock()
      let last: TourRect | null = null
      const tick = () => {
        const vp = viewportNow()
        const to = spotFor(el, target, vp)
        const elapsed = clock() - start
        const t = animate && from ? Math.min(1, elapsed / GLIDE_MS) : 1
        const rect = t >= 1 ? to : lerpRect(from!, to, easeOut(t))
        spotRef.current = rect
        setSpot(rect)
        const settling = last === null || !sameRect(last, to)
        last = to
        if (t < 1 || (settling && elapsed < SETTLE_MS)) {
          frameRef.current = requestAnimationFrame(tick)
        } else {
          frameRef.current = null
          // Onde o alvo parou de fato (a rolagem pode não ter ido até o fim da conta).
          setDockSpot(to)
        }
      }
      frameRef.current = requestAnimationFrame(tick)
    },
    [cancelFrame],
  )

  /** Mede de novo sem animar (tela redimensionada, rolagem, alvo mudou de tamanho). */
  const follow = React.useCallback(() => {
    if (frameRef.current !== null) return
    const target = phase === 'steps' ? STEPS[index] : null
    if (!targetEl || !target || !targetEl.isConnected) return
    const rect = spotFor(targetEl, target, viewportNow())
    spotRef.current = rect
    setSpot(rect)
    setDockSpot(rect)
  }, [phase, index, targetEl])

  const close = React.useCallback(
    (skipped: boolean) => {
      cancelFrame()
      if (skipped) toast(DASHBOARD_TOUR_SKIPPED.title, { description: DASHBOARD_TOUR_SKIPPED.description })
      onComplete()
    },
    [cancelFrame, onComplete],
  )

  const goNext = React.useCallback(() => {
    setActionDone(false)
    if (phase === 'intro') {
      setIndex(0)
      setPhase('steps')
      return
    }
    if (phase === 'finish') {
      close(false)
      return
    }
    if (index >= TOTAL - 1) {
      cancelFrame()
      setTargetEl(null)
      spotRef.current = null
      setSpot(null)
      setDockSpot(null)
      setPhase('finish')
      return
    }
    setIndex(index + 1)
  }, [phase, index, close, cancelFrame])

  const goBack = React.useCallback(() => {
    setActionDone(false)
    if (phase === 'finish') {
      setIndex(TOTAL - 1)
      setPhase('steps')
      return
    }
    if (phase === 'steps' && index > 0) setIndex(index - 1)
  }, [phase, index])

  // Trava a rolagem do fundo, avisa o painel (que mostra o layout padrão) e devolve o foco ao sair.
  React.useEffect(() => {
    if (!active) return
    const previous = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.classList.add('dashboard-tour-active')
    return () => {
      document.body.style.overflow = prevOverflow
      document.documentElement.classList.remove('dashboard-tour-active')
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [active])

  // Altura real do cartão, para posicioná-lo e calcular a rolagem.
  React.useEffect(() => {
    const card = cardRef.current
    if (!active || !card) return
    const ro = new ResizeObserver(() => {
      const h = card.offsetHeight
      if (h > 0) setCoachHeight((prev) => (Math.abs(prev - h) > 1 ? h : prev))
    })
    ro.observe(card)
    return () => ro.disconnect()
  }, [active])

  // A cada passo: acha o alvo (o painel pode ainda estar montando), rola até ele e desliza o destaque.
  React.useEffect(() => {
    if (!active || phase !== 'steps') return
    const target = STEPS[index]
    let tries = 0
    let timer: number | undefined
    let frame = 0

    const attempt = () => {
      const found = findTarget(target)
      if (!found) {
        if (tries++ < FIND_RETRIES) {
          timer = window.setTimeout(attempt, 120)
        } else {
          setTargetEl(null)
          spotRef.current = null
          setSpot(null)
          setDockSpot(null)
        }
        return
      }
      setTargetEl(found.el)
      setUsedFallback(found.fallback)

      const vp = viewportNow()
      const h = cardRef.current?.offsetHeight || TOUR_COACH_ESTIMATE_H
      const box = scroller()
      const r = found.el.getBoundingClientRect()
      const inBox = Boolean(box && box.contains(found.el))
      const delta = inBox
        ? spotlightScrollDelta(
            { top: r.top, left: r.left, width: r.width, height: r.height },
            vp,
            h,
            box!.getBoundingClientRect().top + 12,
          )
        : 0
      const now = spotFor(found.el, target, vp)
      setDockSpot(clipRect({ ...now, top: now.top - delta }, vp))
      if (delta !== 0) box!.scrollBy({ top: delta, behavior: reduced ? 'auto' : 'smooth' })
      glideTo(found.el, target, !reduced)
    }

    frame = requestAnimationFrame(attempt)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      cancelFrame()
    }
  }, [active, phase, index, reduced, glideTo, cancelFrame])

  // Acompanha rolagem, mudança de tamanho da janela e do próprio alvo.
  React.useEffect(() => {
    if (!active || phase !== 'steps') return
    let raf = 0
    const schedule = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(follow)
    }
    const box = scroller()
    box?.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    const ro = new ResizeObserver(schedule)
    if (targetEl) ro.observe(targetEl)
    return () => {
      cancelAnimationFrame(raf)
      box?.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      ro.disconnect()
    }
  }, [active, phase, targetEl, follow])

  // Passo prático: percebe quando a pessoa troca a seleção dentro do destaque (clique ou teclado).
  React.useEffect(() => {
    if (!active || phase !== 'steps') return
    const target = STEPS[index]
    const action = target.action
    if (!action) return
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        const el = r.target as HTMLElement
        if (
          el.getAttribute('aria-selected') === 'true' &&
          el.matches(action.selects) &&
          el.closest(`[data-tour="${target.target}"]`)
        ) {
          setActionDone(true)
          return
        }
      }
    })
    mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] })
    return () => mo.disconnect()
  }, [active, phase, index])

  React.useEffect(() => {
    if (!actionDone) return
    const t = window.setTimeout(goNext, ACTION_ADVANCE_MS)
    return () => window.clearTimeout(t)
  }, [actionDone, goNext])

  // Foco no botão principal a cada passo.
  React.useEffect(() => {
    if (!active) return
    const f = requestAnimationFrame(() => primaryRef.current?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(f)
  }, [active, phase, index])

  // Teclado: → avança, ← volta, Esc sai, Tab fica no cartão (e no destaque de um passo prático).
  React.useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        close(phase !== 'finish')
        return
      }
      if (e.key === 'Tab') {
        const card = cardRef.current
        if (!card) return
        const target = phase === 'steps' ? STEPS[index] : null
        const scope = [...(target?.action && targetEl ? tabbables(targetEl) : []), ...tabbables(card)]
        if (scope.length === 0) return
        e.preventDefault()
        const i = scope.indexOf(document.activeElement as HTMLElement)
        const next = e.shiftKey ? (i <= 0 ? scope.length - 1 : i - 1) : i === -1 || i === scope.length - 1 ? 0 : i + 1
        scope[next].focus({ preventScroll: true })
        return
      }
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      const el = e.target as HTMLElement | null
      if (el?.closest('[role="tablist"], [role="radiogroup"], [role="slider"], input, textarea, select, [contenteditable="true"]')) {
        return
      }
      e.preventDefault()
      if (e.key === 'ArrowRight') goNext()
      else goBack()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [active, phase, index, targetEl, close, goNext, goBack])

  if (!active) return null

  const showSpot = phase === 'steps' && spot !== null
  const coach = showSpot ? computeCoachLayout(dockSpot ?? spot, coachHeight, viewport) : null
  const progressDone = phase === 'intro' ? 0 : phase === 'finish' ? TOTAL : index + 1
  const body = step ? (usedFallback && step.fallbackBody ? step.fallbackBody : step.body) : ''
  const StepIcon = step?.icon
  const announce = step
    ? actionDone && step.action
      ? step.action.feedback
      : `Passo ${index + 1} de ${TOTAL}: ${step.title}${/[.?!]$/.test(step.title) ? '' : '.'} ${body}`
    : ''

  return createPortal(
    <div
      className={cn(
        'dashboard-tour-root pointer-events-none fixed inset-0 z-[260]',
        reduced ? 'dashboard-tour--reduced' : 'dashboard-tour--motion',
      )}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
    >
      {showSpot && spot ? (
        <>
          <TourScrim spot={spot} viewport={viewport} />
          <ClickShield spot={spot} viewport={viewport} open={Boolean(step?.action)} />
          <div
            className="dashboard-tour-cutout-ring"
            data-action={step?.action ? (actionDone ? 'done' : 'waiting') : undefined}
            style={rectStyle(spot)}
            aria-hidden
          />
        </>
      ) : (
        <div
          className={cn(
            'dashboard-tour-backdrop pointer-events-auto absolute inset-0 z-[261]',
            phase === 'steps' ? 'dashboard-tour-backdrop--loading' : 'dashboard-tour-backdrop--intro',
          )}
          aria-hidden
        />
      )}

      <div
        className={cn(
          coach ? 'contents' : 'pointer-events-none fixed inset-0 z-[263] flex items-center justify-center p-4',
        )}
      >
        <div
          ref={cardRef}
          className={cn(
            'dashboard-tour-card pointer-events-auto rounded-xl border border-border bg-background',
            coach ? 'dashboard-tour-card--sheet fixed z-[263]' : 'relative z-[263] w-full max-w-[26rem]',
          )}
          style={coach ? { top: coach.top, left: coach.left, width: coach.width } : undefined}
        >
          <div
            key={phase === 'steps' ? step?.id : phase}
            className="dashboard-tour-card-body space-y-4 p-5"
          >
            <TourProgress done={progressDone} />

            {phase === 'intro' ? (
              <>
                <div className="space-y-2">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
                    {firstName ? `Olá, ${firstName}` : 'Primeiro acesso'}
                  </p>
                  <h2 id={titleId} className="font-display text-2xl font-normal leading-tight tracking-[-0.015em]">
                    {DASHBOARD_TOUR_INTRO.title}
                  </h2>
                  <p id={bodyId} className="text-sm leading-relaxed text-muted-foreground">
                    {DASHBOARD_TOUR_INTRO.body}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="mr-auto inline-flex h-9 items-center rounded-md px-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
                    onClick={() => close(true)}
                  >
                    {DASHBOARD_TOUR_INTRO.skip}
                  </button>
                  <Button ref={primaryRef} type="button" size="sm" className="gap-1.5" onClick={goNext}>
                    {DASHBOARD_TOUR_INTRO.cta}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
                <KeyHint />
              </>
            ) : null}

            {phase === 'steps' && step && StepIcon ? (
              <>
                <div className="space-y-2">
                  <p className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
                    <StepIcon className="h-3.5 w-3.5 text-primary" aria-hidden />
                    Passo {index + 1} de {TOTAL}
                  </p>
                  <h2 id={titleId} className="font-display text-xl font-normal leading-snug tracking-[-0.01em]">
                    {step.title}
                  </h2>
                  <p id={bodyId} className="text-sm leading-relaxed text-muted-foreground">
                    {body}
                  </p>
                </div>

                {step.action ? (
                  <div
                    className={cn(
                      'flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors duration-300 motion-reduce:transition-none',
                      actionDone ? 'border-primary/40 bg-primary/10 text-foreground' : 'border-border bg-muted/40 text-foreground',
                    )}
                  >
                    {actionDone ? (
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                    ) : (
                      <span className="dashboard-tour-action-dot mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden />
                    )}
                    <span>{actionDone ? step.action.feedback : step.action.prompt}</span>
                  </div>
                ) : null}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="mr-auto inline-flex h-9 items-center rounded-md px-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
                    onClick={() => close(true)}
                  >
                    Pular
                  </button>
                  {index > 0 ? (
                    <Button type="button" variant="ghost" size="sm" className="gap-1.5" onClick={goBack}>
                      <ArrowLeft className="h-4 w-4" aria-hidden />
                      Voltar
                    </Button>
                  ) : null}
                  <Button ref={primaryRef} type="button" size="sm" className="gap-1.5" onClick={goNext}>
                    {index === TOTAL - 1 ? 'Concluir' : 'Próximo'}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
                <KeyHint />
              </>
            ) : null}

            {phase === 'finish' ? (
              <>
                <div className="space-y-2">
                  <p className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
                    <Check className="h-3.5 w-3.5 text-primary" aria-hidden />
                    Giro concluído
                  </p>
                  <h2 id={titleId} className="font-display text-2xl font-normal leading-tight tracking-[-0.015em]">
                    {DASHBOARD_TOUR_FINISH.title}
                  </h2>
                  <p id={bodyId} className="text-sm leading-relaxed text-muted-foreground">
                    {DASHBOARD_TOUR_FINISH.body}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="ghost" size="sm" className="mr-auto gap-1.5" onClick={goBack}>
                    <ArrowLeft className="h-4 w-4" aria-hidden />
                    Voltar
                  </Button>
                  <Button ref={primaryRef} type="button" size="sm" className="gap-1.5" onClick={goNext}>
                    {DASHBOARD_TOUR_FINISH.cta}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>,
    document.body,
  )
}
