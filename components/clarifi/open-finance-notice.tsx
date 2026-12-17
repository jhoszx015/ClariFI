'use client'

import { AlertTriangle, Trash2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { BankLogo } from '@/components/clarifi/bank-logo'
import { availableBanks } from '@/lib/data/app-config'
import { useFinanceStore } from '@/lib/store/finance-store'

/**
 * Open Finance ainda não existe no ClariFI: este bloco diz isso com clareza, mostra os bancos
 * planejados e, se houver, permite remover conexões fictícias salvas por versões antigas.
 */
export function OpenFinanceNotice() {
  const bankConnections = useFinanceStore((s) => s.bankConnections)
  const disconnectBank = useFinanceStore((s) => s.disconnectBank)

  return (
    <section id="open-finance" aria-labelledby="open-finance-title" className="scroll-mt-24 space-y-4">
      {bankConnections.length > 0 && (
        <Card className="border-warning/40 bg-warning/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-5 w-5 text-warning" aria-hidden />
              Conexões de demonstração salvas
            </CardTitle>
            <CardDescription>
              Criadas por uma versão de demonstração do ClariFI, com{' '}
              <span className="font-medium text-foreground">saldos fictícios</span> que não vêm do seu banco.
              Recomendamos removê-las.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {bankConnections.map((connection) => (
              <div
                key={connection.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-card p-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <BankLogo name={connection.bankName} bankId={connection.bankInstitutionId} size={32} />
                  <p className="truncate text-sm font-medium">{connection.bankName}</p>
                </div>
                <Button variant="outline" size="sm" className="gap-2" onClick={() => disconnectBank(connection.id)}>
                  <Trash2 className="h-4 w-4" aria-hidden />
                  Remover
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="border-border/60">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle id="open-finance-title" className="text-base">
              Conexão direta com bancos
            </CardTitle>
            <span className="rounded-full border border-border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              Em breve
            </span>
          </div>
          <CardDescription>
            A conexão automática (Open Finance) ainda não está disponível e nenhum banco está conectado ao
            ClariFI. Enquanto isso, exporte o extrato no app do seu banco e importe o arquivo acima.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-6" aria-label="Bancos planejados">
            {availableBanks.map((bank) => (
              <li key={bank.id} className="flex min-w-0 flex-col items-center gap-2 text-center">
                <BankLogo name={bank.name} bankId={bank.id} color={bank.color} size={44} />
                <span className="line-clamp-2 w-full text-xs leading-tight text-muted-foreground">{bank.name}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </section>
  )
}
