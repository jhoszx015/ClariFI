'use client'

/**
 * Selo de "conta criada": cobre o formulário, o anel se desenha e o check entra em seguida,
 * antes de abrir o painel. Com "reduzir movimento" aparece já desenhado.
 */
export function AccountCreatedMark() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="account-created absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-card/92 backdrop-blur-sm"
    >
      <svg viewBox="0 0 64 64" className="h-20 w-20" aria-hidden>
        <circle cx="32" cy="32" r="28" className="account-created__ring" />
        <path d="M20 33 L28.5 41 L44 24" className="account-created__check" />
      </svg>
      <p className="font-display text-2xl tracking-[-0.01em] text-foreground">Conta criada</p>
      <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
        Abrindo seu painel
      </p>
    </div>
  )
}
