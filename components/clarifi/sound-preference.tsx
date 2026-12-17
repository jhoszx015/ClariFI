'use client'

import { useSyncExternalStore } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { setSoundsEnabled, soundsEnabled, subscribeSounds } from '@/lib/sound/ui-sounds'

/** Liga/desliga os sons da interface. A escolha fica salva neste navegador. */
export function SoundPreference() {
  const on = useSyncExternalStore(subscribeSounds, soundsEnabled, () => true)
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        {on ? (
          <Volume2 className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden />
        ) : (
          <VolumeX className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden />
        )}
        <div>
          <label htmlFor="ui-sounds" className="text-sm font-medium text-foreground">
            Sons da interface
          </label>
          <p className="text-xs text-muted-foreground">
            Um clique curto em botões, links e opções, e sons próprios ao trocar o tema, editar o painel e entrar.
          </p>
        </div>
      </div>
      <Switch id="ui-sounds" checked={on} onCheckedChange={setSoundsEnabled} />
    </div>
  )
}
