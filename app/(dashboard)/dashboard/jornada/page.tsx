'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { DashboardPanelBack } from '@/components/clarifi/dashboard-panel-back'
import { JornadaPlay } from '@/components/clarifi/jornada/jornada-play'
import { JornadaReport } from '@/components/clarifi/jornada/jornada-report'
import { JornadaStart } from '@/components/clarifi/jornada/jornada-start'
import { ACHIEVEMENTS, allocate, chooseOption, continueAfterCard, nextMonth } from '@/lib/jornada/engine'
import { useAuthStore } from '@/lib/store/auth-store'
import { selectUserJourneys, useJornadaStore } from '@/lib/store/jornada-store'
import { playSound } from '@/lib/sound/ui-sounds'

const subscribeNothing = () => () => {}

/**
 * Jornada: simulação educativa em que cada rodada é um mês. Valores fictícios,
 * guardados à parte dos dados reais da conta.
 */
export default function JornadaPage() {
  const mounted = useSyncExternalStore(subscribeNothing, () => true, () => false)
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const record = useJornadaStore(selectUserJourneys(userId))
  const start = useJornadaStore((s) => s.start)
  const apply = useJornadaStore((s) => s.apply)
  const abandon = useJornadaStore((s) => s.abandon)
  const journey = record.current

  useAchievementToasts(journey?.achievements ?? null, journey?.seed ?? null)

  if (!mounted || !userId) return null

  return (
    <div className="space-y-8 pb-10">
      <DashboardPanelBack />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-normal tracking-[-0.015em] text-foreground md:text-4xl">Jornada</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Um jogo de decisões: escolha um objetivo e chegue até ele, um mês de cada vez. É uma simulação com
            valores fictícios; nada daqui entra nos seus registros.
          </p>
        </div>
        {journey && journey.phase !== 'ended' ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="sm" className="self-start text-muted-foreground sm:self-auto">
                Abandonar jornada
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Abandonar esta jornada?</AlertDialogTitle>
                <AlertDialogDescription>
                  A partida atual será perdida e não conta no seu histórico. Você volta para a escolha do objetivo.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Continuar jogando</AlertDialogCancel>
                <AlertDialogAction onClick={() => abandon(userId)}>Abandonar</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : null}
      </div>

      {!journey ? (
        <JornadaStart record={record} onStart={(goal, label) => start(userId, goal, label)} />
      ) : journey.phase === 'ended' ? (
        <JornadaReport
          journey={journey}
          record={record}
          onReplay={() => start(userId, journey.goal, journey.goalLabel)}
          onNewGoal={() => abandon(userId)}
        />
      ) : (
        <JornadaPlay
          journey={journey}
          onChoose={(optionId) => apply(userId, (s) => chooseOption(s, optionId))}
          onContinue={() => apply(userId, continueAfterCard)}
          onAllocate={(alloc) => apply(userId, (s) => allocate(s, alloc))}
          onNextMonth={() => {
            if (journey.outcome === 'goal') playSound('success')
            apply(userId, nextMonth)
          }}
        />
      )}
    </div>
  )
}

/** Avisa cada conquista nova uma vez, sem repetir as que já existiam ao abrir a página. */
function useAchievementToasts(achievements: string[] | null, seed: number | null) {
  const seen = useRef<{ seed: number | null; ids: Set<string> } | null>(null)

  useEffect(() => {
    if (!achievements) return
    if (!seen.current || seen.current.seed !== seed) {
      seen.current = { seed, ids: new Set(achievements) }
      return
    }
    const fresh = achievements.filter((id) => !seen.current!.ids.has(id))
    for (const id of fresh) {
      seen.current.ids.add(id)
      const a = ACHIEVEMENTS.find((x) => x.id === id)
      if (!a) continue
      playSound('success')
      toast.success(`Conquista: ${a.title}`, { description: a.description })
    }
  }, [achievements, seed])
}
