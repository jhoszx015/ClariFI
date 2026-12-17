'use client'

import Link from 'next/link'
import { Users } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { useFinanceStore } from '@/lib/store/finance-store'

/**
 * Modo casal/família. Ligado, mostra "Finanças em conjunto" no menu e a opção de marcar
 * despesas e metas como da casa. Desligar não apaga nada do que já foi registrado.
 */
export function HouseholdPreference() {
  const on = useFinanceStore((s) => s.householdEnabled)
  const setOn = useFinanceStore((s) => s.setHouseholdEnabled)
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <Users className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden />
        <div>
          <label htmlFor="household-mode" className="text-sm font-medium text-foreground">
            Modo casal ou família
          </label>
          <p className="text-xs text-muted-foreground">
            Mostra Finanças em conjunto no menu e permite marcar despesas e metas como da casa.
            {on && (
              <>
                {' '}
                <Link href="/dashboard/compartilhado" className="text-ink underline-offset-4 hover:underline">
                  Abrir Finanças em conjunto
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
      <Switch id="household-mode" checked={on} onCheckedChange={setOn} />
    </div>
  )
}
