'use client'

import { useImperativeHandle, useRef, useState, type Ref } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { getPasswordRequirements } from '@/lib/auth/password-rules'
import { cn } from '@/lib/utils'
import { playSound } from '@/lib/sound/ui-sounds'

/**
 * Campo de senha "estilingue": a linha de base do campo é o traço do registrador.
 * Senha fraca tensiona a linha (ela cede para baixo, em vermelho de sinal); senha forte
 * deixa a linha reta e calma. Ao tentar enviar uma senha fraca, `fling()` puxa a linha
 * como um elástico e arremessa os pontos da senha para fora da tela.
 */

export type SlingshotPasswordHandle = {
  /** Arremessa a senha atual para fora e resolve quando o campo estiver vazio. */
  fling: () => Promise<void>
  /** Senha recusada no login: os pontos caem até o fim do cartão, quicam e somem. */
  fall: () => Promise<void>
}

type Props = {
  id: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  placeholder?: string
  /** Mostra a linha de força e a dica (cadastro). No login fica desligado. */
  meter?: boolean
  autoComplete?: string
  ref?: Ref<SlingshotPasswordHandle>
}

type Strength = { level: 0 | 1 | 2 | 3; label: string; hint: string }

export function passwordStrength(password: string): Strength {
  if (!password) return { level: 0, label: '', hint: 'Uma frase longa vale mais que símbolos.' }
  const met = getPasswordRequirements(password).filter((r) => r.valid).length
  if (met >= 5 && password.length >= 12)
    return { level: 3, label: 'Forte', hint: 'Forte. Comprimento vence esperteza.' }
  if (met >= 5) return { level: 3, label: 'Boa', hint: 'Boa. Mais alguns caracteres a deixam ainda mais forte.' }
  if (met >= 3) {
    const missing = getPasswordRequirements(password)
      .filter((r) => !r.valid)
      .map((r) => r.label.toLowerCase())
    return { level: 2, label: 'Quase', hint: `Falta: ${missing.join(', ')}.` }
  }
  return { level: 1, label: 'Fraca', hint: 'Padrão comum. Comprimento vence símbolos.' }
}

/** Quanto a linha cede (px) para cada nível: a fraqueza vira tensão visível. */
const SAG = [0, 7, 3.5, 0] as const

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function SlingshotPasswordField({
  id,
  value,
  onChange,
  disabled,
  placeholder,
  meter = true,
  autoComplete = 'new-password',
  ref,
}: Props) {
  const [failed, setFailed] = useState(false)
  const [show, setShow] = useState(false)
  const [flinging, setFlinging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const pathRef = useRef<SVGPathElement>(null)

  const strength = passwordStrength(value)
  const restingSag = meter ? SAG[strength.level] : 0
  const tone = !meter
    ? failed
      ? 'signal'
      : 'idle'
    : strength.level === 3
      ? 'success'
      : strength.level === 2
        ? 'warning'
        : strength.level === 1
          ? 'signal'
          : 'idle'

  /** Cria os pontos numa camada fixa por cima de tudo, alinhados ao texto do campo. */
  const spawnDots = (input: HTMLInputElement, color: string) => {
    const rect = input.getBoundingClientRect()
    const count = Math.min(value.length, 28)
    const step = Math.min(10, (rect.width - 56) / count)
    const layer = document.createElement('div')
    layer.setAttribute('aria-hidden', 'true')
    layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:400'
    const dots = Array.from({ length: count }, (_, i) => {
      const d = document.createElement('span')
      d.style.cssText = `position:fixed;left:${rect.left + 13 + i * step}px;top:${rect.top + rect.height / 2 - 3}px;width:6px;height:6px;border-radius:999px;background:${color}`
      layer.appendChild(d)
      return d
    })
    document.body.appendChild(layer)
    return { layer, dots, rect }
  }

  const setSag = (sag: number) => {
    pathRef.current?.setAttribute('d', `M0 2 Q 50 ${2 + sag * 2} 100 2`)
  }

  useImperativeHandle(ref, () => ({
    fling: () =>
      new Promise<void>((resolve) => {
        const input = inputRef.current
        if (!input || !value || prefersReducedMotion()) {
          onChange('')
          resolve()
          return
        }
        setFlinging(true)
        const rect = input.getBoundingClientRect()
        const count = Math.min(value.length, 28)
        const step = Math.min(10, (rect.width - 56) / count)
        const startX = rect.left + 13
        const y = rect.top + rect.height / 2

        // Camada fixa por cima de tudo: os pontos saem da página de verdade.
        const layer = document.createElement('div')
        layer.setAttribute('aria-hidden', 'true')
        layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:400'
        const color = getComputedStyle(document.documentElement).getPropertyValue('--signal').trim()
        const dots = Array.from({ length: count }, (_, i) => {
          const d = document.createElement('span')
          d.style.cssText = `position:fixed;left:${startX + i * step}px;top:${y - 3}px;width:6px;height:6px;border-radius:999px;background:${color}`
          layer.appendChild(d)
          return d
        })
        document.body.appendChild(layer)

        // 1) Puxa: a linha cede e os pontos acompanham a curva (mais no meio).
        const PULL = 320
        const pullStart = performance.now()
        const pull = (now: number) => {
          const t = Math.min(1, (now - pullStart) / PULL)
          const e = 1 - Math.pow(1 - t, 3)
          const sag = restingSag + (16 - restingSag) * e
          setSag(sag)
          dots.forEach((d, i) => {
            const u = count > 1 ? i / (count - 1) : 0.5
            d.style.transform = `translateY(${sag * 2 * Math.sin(Math.PI * (0.15 + u * 0.7)) * e}px)`
          })
          if (t < 1) requestAnimationFrame(pull)
          else release()
        }

        // 2) Solta: a linha volta com um tranco elástico e os pontos são arremessados.
        const release = () => {
          const relStart = performance.now()
          const spring = (now: number) => {
            const t = (now - relStart) / 1000
            const sag = 16 * Math.exp(-7 * t) * Math.cos(18 * t)
            setSag(sag)
            if (t < 0.9) requestAnimationFrame(spring)
            else setSag(0)
          }
          requestAnimationFrame(spring)

          playSound('whoosh')
          const flights = dots.map((d, i) => {
            const u = count > 1 ? i / (count - 1) : 0.5
            const from = d.style.transform || 'translateY(0px)'
            const dx = (u - 0.35) * 260 + (Math.random() - 0.5) * 120
            const dy = -(window.innerHeight * 0.55 + Math.random() * window.innerHeight * 0.5)
            const rot = (Math.random() - 0.5) * 540
            return d.animate(
              [
                { transform: from, opacity: 1 },
                { transform: `translate(${dx * 0.6}px, ${dy * 0.55}px) rotate(${rot / 2}deg) scale(1.1)`, opacity: 1, offset: 0.55 },
                { transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg) scale(0.6)`, opacity: 0 },
              ],
              { duration: 760 + Math.random() * 260, delay: i * 14, easing: 'cubic-bezier(0.2, 0.75, 0.3, 1)', fill: 'forwards' },
            ).finished
          })
          onChange('')
          Promise.all(flights)
            .catch(() => {})
            .finally(() => {
              layer.remove()
              setFlinging(false)
              inputRef.current?.focus()
              resolve()
            })
        }
        requestAnimationFrame(pull)
      }),

    fall: () =>
      new Promise<void>((resolve) => {
        const input = inputRef.current
        setFailed(true)
        window.setTimeout(() => setFailed(false), 1600)
        playSound('error')
        if (!input || !value || prefersReducedMotion()) {
          onChange('')
          resolve()
          return
        }
        setFlinging(true)
        const color = getComputedStyle(document.documentElement).getPropertyValue('--signal').trim()
        const { layer, dots, rect } = spawnDots(input, color)
        // O "chão" é o fim do cartão do formulário (ou um pouco abaixo do campo).
        const card = input.closest('[data-slot="card"]')
        const floor = (card ? card.getBoundingClientRect().bottom - 14 : rect.bottom + 160) - (rect.top + rect.height / 2)
        onChange('')
        const falls = dots.map((d, i) => {
          const drift = (Math.random() - 0.5) * 70
          const delay = i * 28 + Math.random() * 60
          const bounce = 18 + Math.random() * 22
          // Som de cada ponto batendo no chão, com o atraso da queda.
          window.setTimeout(() => playSound('thud'), delay + 430)
          return d.animate(
            [
              { transform: 'translate(0,0)', opacity: 1, easing: 'cubic-bezier(0.55, 0, 1, 0.45)' },
              { transform: `translate(${drift * 0.6}px, ${floor}px)`, offset: 0.42, easing: 'cubic-bezier(0, 0.55, 0.45, 1)' },
              { transform: `translate(${drift * 0.85}px, ${floor - bounce}px)`, offset: 0.58, easing: 'cubic-bezier(0.55, 0, 1, 0.45)' },
              { transform: `translate(${drift}px, ${floor}px) scaleY(0.7)`, offset: 0.72 },
              { transform: `translate(${drift}px, ${floor}px)`, opacity: 1, offset: 0.86 },
              { transform: `translate(${drift}px, ${floor}px)`, opacity: 0 },
            ],
            { duration: 1150, delay, fill: 'forwards' },
          ).finished
        })
        Promise.all(falls)
          .catch(() => {})
          .finally(() => {
            layer.remove()
            setFlinging(false)
            inputRef.current?.focus()
            resolve()
          })
      }),
  }))

  return (
    <div className="space-y-1.5">
      <div className="relative">
        <Input
          ref={inputRef}
          id={id}
          type={show ? 'text' : 'password'}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          autoComplete={autoComplete}
          aria-describedby={meter ? `${id}-strength` : undefined}
          aria-invalid={failed || undefined}
          className={cn(
            'pr-11 transition-[border-color,box-shadow] duration-300',
            flinging && 'text-transparent',
            failed && 'password-shake border-signal/60',
            tone === 'success' && 'border-success/60 focus-visible:ring-success/25',
            tone === 'signal' && 'border-signal/45',
          )}
        />
        <button
          type="button"
          className="absolute right-0 top-0 flex h-full w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
          onClick={() => {
            setShow((s) => !s)
            playSound('tick')
          }}
          aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
        {/* Linha de base: o "elástico" do estilingue */}
        <svg
          className="pointer-events-none absolute left-1 top-[calc(100%-2px)] h-9 w-[calc(100%-0.5rem)] overflow-visible"
          viewBox="0 0 100 36"
          preserveAspectRatio="none"
          aria-hidden
        >
          <path
            ref={pathRef}
            d={`M0 2 Q 50 ${2 + restingSag * 2} 100 2`}
            fill="none"
            vectorEffect="non-scaling-stroke"
            strokeWidth={1.5}
            strokeLinecap="round"
            className={cn(
              'transition-[stroke] duration-500',
              tone === 'success' && 'stroke-success',
              tone === 'warning' && 'stroke-warning',
              tone === 'signal' && 'stroke-signal',
              tone === 'idle' && 'stroke-transparent',
            )}
          />
        </svg>
      </div>
      {meter ? (
      <p
        id={`${id}-strength`}
        aria-live="polite"
        className="flex min-h-[1.25rem] items-baseline gap-2 pt-2 text-xs"
      >
        {strength.label ? (
          <span
            className={cn(
              'font-mono text-[10.5px] uppercase tracking-[0.12em]',
              tone === 'success' && 'text-success',
              tone === 'warning' && 'text-warning',
              tone === 'signal' && 'text-signal',
            )}
          >
            {strength.label}
          </span>
        ) : null}
        <span className="text-muted-foreground">{strength.hint}</span>
      </p>
      ) : null}
    </div>
  )
}
