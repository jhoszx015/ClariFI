'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useFinanceStore } from '@/lib/store/finance-store'
import { DashboardPanelBack } from '@/components/clarifi/dashboard-panel-back'
import { availableBanks } from '@/lib/data/app-config'
import { resolveBankLogoUrl } from '@/lib/data/bank-logos'
import { AlertTriangle, ArrowRight, Building2, Clock, FileUp, Landmark, Receipt, Trash2 } from 'lucide-react'

/**
 * Conexão bancária (Open Finance) — ainda não disponível. A importação de extratos OFX/CSV
 * fica em /dashboard/importar.
 *
 * Versões anteriores simulavam uma conexão Open Finance e geravam saldos aleatórios.
 * Esta página não cria mais conexões: mostra o que está planejado, aponta os caminhos
 * manuais que já funcionam e permite remover conexões simuladas salvas antes.
 */
export default function BankConnectionPage() {
  const bankConnections = useFinanceStore((state) => state.bankConnections)
  const disconnectBank = useFinanceStore((state) => state.disconnectBank)
  const [logoErrors, setLogoErrors] = useState<Record<string, boolean>>({})

  return (
    <div className="space-y-6">
      <DashboardPanelBack />

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display tracking-[-0.015em] text-3xl font-normal text-foreground md:text-4xl">Conexão bancária</h1>
          <Badge variant="secondary" className="gap-1">
            <Clock className="h-3 w-3" />
            Em breve
          </Badge>
        </div>
        <p className="text-muted-foreground">
          A conexão automática com bancos ainda não está disponível. Você pode importar o extrato do seu
          banco em arquivo (OFX ou CSV) ou registrar movimentações e saldos manualmente.
        </p>
      </div>

      {bankConnections.length > 0 && (
        <Card className="border-warning/40 bg-warning/5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
              <CardTitle className="text-base">Conexões de demonstração salvas</CardTitle>
            </div>
            <CardDescription>
              Estas conexões foram criadas por uma versão de demonstração do ClariFI e têm{' '}
              <span className="font-medium text-foreground">saldos fictícios</span>. Elas não vêm do seu
              banco e não devem ser usadas para decisões. Recomendamos removê-las.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {bankConnections.map((connection) => (
              <div
                key={connection.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border/50 p-3"
              >
                <div className="flex items-center gap-3">
                  <Building2 className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="font-medium">{connection.bankName}</p>
                    <p className="text-xs text-muted-foreground">Demonstração · saldo fictício</p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={() => disconnectBank(connection.id)}
                >
                  <Trash2 className="h-4 w-4" />
                  Remover
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>O que já funciona hoje</CardTitle>
          <CardDescription>Caminhos manuais, com os seus próprios dados.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/dashboard/importar"
            className="flex items-center gap-3 rounded-lg border border-primary/40 bg-primary/5 p-4 transition-colors hover:border-primary/60 hover:bg-primary/10 sm:col-span-2"
          >
            <FileUp className="h-5 w-5 text-primary" />
            <div className="flex-1">
              <p className="font-medium">Importar extrato (OFX ou CSV)</p>
              <p className="text-xs text-muted-foreground">
                Exporte o extrato no app do seu banco e traga os lançamentos de uma vez
              </p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </Link>
          <Link
            href="/dashboard/transacoes"
            className="flex items-center gap-3 rounded-lg border border-border/50 p-4 transition-colors hover:border-primary/50 hover:bg-muted/50"
          >
            <Receipt className="h-5 w-5 text-primary" />
            <div className="flex-1">
              <p className="font-medium">Registrar transações</p>
              <p className="text-xs text-muted-foreground">Receitas e despesas do dia a dia</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </Link>
          <Link
            href="/dashboard/contas"
            className="flex items-center gap-3 rounded-lg border border-border/50 p-4 transition-colors hover:border-primary/50 hover:bg-muted/50"
          >
            <Landmark className="h-5 w-5 text-primary" />
            <div className="flex-1">
              <p className="font-medium">Cadastrar contas e saldos</p>
              <p className="text-xs text-muted-foreground">Conta corrente, investimentos e mais</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <FileUp className="h-5 w-5 text-muted-foreground" />
            <CardTitle>Planejado</CardTitle>
          </div>
          <CardDescription>
            A conexão direta com bancos (Open Finance) não está disponível. Nenhuma instituição está
            conectada ao ClariFI no momento.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {availableBanks.map((bank) => {
              const catalogLogo = resolveBankLogoUrl({ bankId: bank.id, bankName: bank.name })
              return (
                <div
                  key={bank.id}
                  aria-disabled="true"
                  className="flex items-center gap-3 rounded-lg border border-dashed border-border/60 p-4 opacity-70"
                >
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-lg"
                    style={{ backgroundColor: bank.color + '20' }}
                  >
                    {!logoErrors[bank.id] ? (
                      <Image
                        src={catalogLogo ?? `/banks/${bank.id}.png`}
                        alt={bank.name}
                        width={28}
                        height={28}
                        className="h-7 w-7 rounded object-contain"
                        onError={() => setLogoErrors((prev) => ({ ...prev, [bank.id]: true }))}
                      />
                    ) : (
                      <Building2 className="h-5 w-5" style={{ color: bank.color }} />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{bank.name}</p>
                    <p className="text-xs text-muted-foreground">Indisponível no momento</p>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
