import { cn } from '@/lib/utils'

/**
 * Marca do ClariFI: um traço de registrador com um pico, dentro de um quadro.
 * Desenhado em SVG, herda a cor do texto (currentColor) e usa a tinta cobalto no traço.
 */
export function ClariMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('h-6 w-6 shrink-0', className)} aria-hidden fill="none">
      <rect x="0.75" y="0.75" width="22.5" height="22.5" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M3.5 15.5 L8 14.2 L10.6 15 L13 6.5 L14.6 15.8 L17 13.8 L20.5 14.6"
        stroke="var(--ink)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

type WordmarkProps = {
  className?: string
  /** Esconde o texto e deixa só o símbolo (ex.: sidebar recolhida). */
  compact?: boolean
}

export function Wordmark({ className, compact = false }: WordmarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 text-foreground', className)}>
      <ClariMark />
      {!compact && (
        <span className="font-display text-[1.45rem] leading-none tracking-[-0.02em]">
          Clari<span className="italic">FI</span>
        </span>
      )}
    </span>
  )
}
