'use client'

import { useEffect } from 'react'
import { installClickSounds } from '@/lib/sound/ui-sounds'

/** Liga o som de clique do site inteiro (respeita a preferência em Perfil → Preferências). */
export function UiClickSounds() {
  useEffect(() => installClickSounds(), [])
  return null
}
