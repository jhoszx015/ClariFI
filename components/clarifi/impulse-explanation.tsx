import type { Transaction } from '@/types'

/**
 * Explica por que o detector sinalizou uma compra. A linguagem é de hipótese:
 * o app não sabe se a compra foi planejada, só compara com o histórico da pessoa.
 */
export function ImpulseExplanation({ transaction }: { transaction: Transaction }) {
  if (!transaction.isImpulsive) return null
  const factors = transaction.impulseFactors ?? []
  return (
    <details className="mt-1 text-left text-xs text-muted-foreground [&_summary]:cursor-pointer">
      <summary className="font-medium text-amber-700 dark:text-amber-400">
        Por que este sinal? ({transaction.impulsiveScore ?? 0}/100)
      </summary>
      <div className="mt-1 max-w-xs space-y-1">
        <p>Pode ter sido uma compra não planejada. É uma hipótese com base no seu histórico, não um julgamento:</p>
        {factors.length > 0 ? (
          <ul className="list-disc space-y-0.5 pl-4">
            {factors.map((f) => (
              <li key={f.id}>
                {f.label} <span className="tabular-nums">(+{f.points})</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>Sem detalhes disponíveis para este lançamento.</p>
        )}
        <p>Se a compra foi planejada, pode ignorar este aviso.</p>
      </div>
    </details>
  )
}
