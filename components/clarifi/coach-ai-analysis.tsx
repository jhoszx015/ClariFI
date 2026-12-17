'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { useFinanceStore } from '@/lib/store/finance-store'
import { budgetLimitsByCategory } from '@/lib/data/budget-monarch'
import {
  buildCoachSummary,
  COACH_MIN_MONTH_TRANSACTIONS,
  type CoachSummary,
} from '@/lib/ai/coach-summary'
import { fetchCoachAnalysis } from '@/lib/ai/coach-analysis'
import { AI_UNAVAILABLE_MESSAGE, useAiAvailability } from '@/lib/ai/availability'
import { Sparkles, ShieldCheck, History, Loader2, CircleOff } from 'lucide-react'

const brl = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)

/** Renderiza o texto da IA como texto simples: tópicos com "-" e trechos em **negrito**. Sem HTML. */
function renderAnalysis(text: string): ReactNode {
  const blocks: ReactNode[] = []
  let items: string[] = []
  const inline = (line: string, key: string) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={`${key}-${i}`}>{part.slice(2, -2)}</strong>
      ) : (
        part
      ),
    )
  const flush = () => {
    if (items.length === 0) return
    const k = `ul-${blocks.length}`
    blocks.push(
      <ul key={k} className="list-disc space-y-1 pl-5">
        {items.map((it, i) => (
          <li key={i}>{inline(it, `${k}-${i}`)}</li>
        ))}
      </ul>,
    )
    items = []
  }
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim()
    if (!line) {
      flush()
      continue
    }
    const bullet = /^([-*•]|\d+[.)])\s+(.*)$/.exec(line)
    if (bullet) {
      items.push(bullet[2])
    } else {
      flush()
      blocks.push(<p key={`p-${blocks.length}`}>{inline(line, `p-${blocks.length}`)}</p>)
    }
  }
  flush()
  return blocks
}

function SummaryPreview({ summary }: { summary: CoachSummary }) {
  return (
    <div className="space-y-2 text-sm">
      <ul className="list-disc space-y-0.5 pl-5 text-muted-foreground">
        <li>
          Mês {summary.mesReferencia} (dia {summary.diasDecorridosNoMes} de {summary.diasNoMes}): receitas{' '}
          {brl(summary.receitasMes)}, despesas {brl(summary.despesasMes)}
          {summary.taxaPoupancaPct !== null ? `, taxa de poupança ${summary.taxaPoupancaPct.toFixed(1)}%` : ''}
        </li>
        <li>
          Mês anterior: receitas {brl(summary.receitasMesAnterior)}, despesas {brl(summary.despesasMesAnterior)}
        </li>
        <li>Despesas por categoria ({summary.despesasPorCategoria.length} categorias), deste mês e do anterior</li>
        {summary.limitesPorCategoria.length > 0 && (
          <li>Limites de gasto definidos ({summary.limitesPorCategoria.length}) e quanto já foi usado</li>
        )}
        {summary.metas.length > 0 && <li>Metas: tipo, progresso (%) e meses até o prazo ({summary.metas.length})</li>}
        <li>
          {summary.transacoesNoMes} transações no mês, {summary.comprasComSinalDeImpulsoNoMes} com sinal de impulso
        </li>
      </ul>
      <p className="text-xs text-muted-foreground">
        Não são enviados: descrições das transações, nomes de metas e de contas, seu nome, e-mail ou qualquer
        identificador.
      </p>
      <details className="text-xs">
        <summary className="cursor-pointer font-medium text-foreground">Ver exatamente o que será enviado</summary>
        <pre className="mt-2 max-h-64 overflow-auto rounded-md bg-muted p-3 text-[11px] leading-relaxed">
          {JSON.stringify(summary, null, 2)}
        </pre>
      </details>
    </div>
  )
}

export function CoachAiAnalysis() {
  const transactions = useFinanceStore((s) => s.transactions)
  const goals = useFinanceStore((s) => s.goals)
  const budget = useFinanceStore((s) => s.budgetBudgetedByLineId)
  const aiShareLog = useFinanceStore((s) => s.aiShareLog)
  const addAiShareLogEntry = useFinanceStore((s) => s.addAiShareLogEntry)
  const clearAiShareLog = useFinanceStore((s) => s.clearAiShareLog)

  const summary = useMemo(
    () => buildCoachSummary({ transactions, goals, categoryLimits: budgetLimitsByCategory(budget) }),
    [transactions, goals, budget],
  )
  const enoughData = summary.transacoesNoMes >= COACH_MIN_MONTH_TRANSACTIONS
  const unavailable = useAiAvailability() === 'unavailable'

  const [consent, setConsent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [analysis, setAnalysis] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleAnalyze = async () => {
    if (!consent || !enoughData || loading || unavailable) return
    // Cópia congelada: o registro guarda exatamente o que saiu do navegador.
    const payload = structuredClone(summary)
    setLoading(true)
    setError(null)
    setAnalysis(null)
    const result = await fetchCoachAnalysis(payload)
    addAiShareLogEntry({ purpose: 'coach_analysis', payload, status: result.ok ? 'ok' : 'error' })
    setLoading(false)
    // O consentimento vale para um envio; o próximo pede de novo.
    setConsent(false)
    if (result.ok) setAnalysis(result.analysis)
    else setError(result.message)
  }

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          Análise do mês com IA <span className="text-sm font-normal text-muted-foreground">(opcional)</span>
        </CardTitle>
        <CardDescription>
          As recomendações acima são calculadas no seu navegador. Se quiser, envie um resumo agregado do mês para
          uma IA (Anthropic, Claude) comentar seus números.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {unavailable ? (
          <p role="status" className="flex items-start gap-2 text-sm text-muted-foreground">
            <CircleOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {AI_UNAVAILABLE_MESSAGE} As recomendações acima não dependem da IA.
          </p>
        ) : !enoughData ? (
          <p className="text-sm text-muted-foreground">
            Registre pelo menos {COACH_MIN_MONTH_TRANSACTIONS} transações neste mês para pedir uma análise. Com
            poucos dados, qualquer comentário seria especulação.
          </p>
        ) : (
          <>
            <div className="rounded-lg border border-border/60 p-3">
              <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                <ShieldCheck className="h-4 w-4 text-primary" />O que será enviado
              </p>
              <SummaryPreview summary={summary} />
            </div>
            <div className="flex items-start gap-2">
              <Checkbox
                id="coach-ai-consent"
                checked={consent}
                onCheckedChange={(v) => setConsent(v === true)}
                className="mt-0.5"
              />
              <Label htmlFor="coach-ai-consent" className="text-sm font-normal leading-snug">
                Autorizo enviar este resumo agregado ao provedor de IA (Anthropic) para gerar uma análise. Entendo
                que a resposta é gerada automaticamente, pode conter erros e não é aconselhamento financeiro ou de
                investimento.
              </Label>
            </div>
            <Button onClick={handleAnalyze} disabled={!consent || loading} className="gap-2">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {loading ? 'Gerando análise…' : 'Enviar resumo e gerar análise'}
            </Button>
          </>
        )}

        {error && !unavailable && <p className="text-sm text-destructive">{error}</p>}

        {analysis && (
          <div className="space-y-3 rounded-lg border border-border/60 bg-muted/30 p-4 text-sm leading-relaxed">
            {renderAnalysis(analysis)}
            <p className="border-t border-border/60 pt-2 text-xs text-muted-foreground">
              Gerado por IA a partir do resumo enviado. Pode conter erros e não substitui um profissional. Não é
              aconselhamento financeiro ou de investimento.
            </p>
          </div>
        )}

        {aiShareLog.length > 0 && (
          <details className="text-sm">
            <summary className="flex cursor-pointer items-center gap-1.5 font-medium">
              <History className="h-4 w-4" />
              Histórico de envios à IA ({aiShareLog.length})
            </summary>
            <div className="mt-2 space-y-2">
              <p className="text-xs text-muted-foreground">
                Guardado só neste navegador. Mostra exatamente o que saiu em cada envio.
              </p>
              {aiShareLog.map((entry) => (
                <details key={entry.id} className="rounded-md border border-border/50 p-2 text-xs">
                  <summary className="cursor-pointer">
                    {new Date(entry.sentAt).toLocaleString('pt-BR')} · análise do coach ·{' '}
                    {entry.status === 'ok' ? 'respondida' : 'falhou'}
                  </summary>
                  <pre className="mt-2 max-h-48 overflow-auto rounded bg-muted p-2 text-[11px]">
                    {JSON.stringify(entry.payload, null, 2)}
                  </pre>
                </details>
              ))}
              <Button variant="outline" size="sm" onClick={clearAiShareLog}>
                Apagar histórico de envios
              </Button>
            </div>
          </details>
        )}
      </CardContent>
    </Card>
  )
}
