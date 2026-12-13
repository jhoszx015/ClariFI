'use client'

import * as React from 'react'

/**
 * Fundo global: papel milimetrado do registrador (só CSS, sem animação).
 * A classe no <html> deixa o fundo do body transparente para o papel aparecer.
 */
export function AmbientBackground() {
  React.useEffect(() => {
    document.documentElement.classList.add('has-ambient-background')
    document.body.classList.add('ambient-background-active')
    return () => {
      document.documentElement.classList.remove('has-ambient-background')
      document.body.classList.remove('ambient-background-active')
    }
  }, [])

  return (
    <div className="ambient-background" aria-hidden>
      <div className="chart-ground" />
    </div>
  )
}
