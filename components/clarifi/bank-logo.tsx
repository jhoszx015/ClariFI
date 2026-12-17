'use client'

import { useState } from 'react'
import Image from 'next/image'
import { bankInitials, readableTextOn, resolveBankLogoUrl } from '@/lib/data/bank-logos'
import { cn } from '@/lib/utils'

type BankLogoProps = {
  name: string
  bankId?: string
  /** Cor da marca, usada no fallback com iniciais. */
  color?: string
  size?: number
  className?: string
}

/**
 * Logo de banco num quadrado de cantos arredondados, sempre do mesmo tamanho.
 * Os arquivos já vêm padronizados (quadrados, sem margem), então a imagem preenche o espaço
 * sem distorcer. Sem logo, ou se ele não carregar, mostra as iniciais na cor do banco.
 * É decorativo: o nome do banco deve aparecer em texto ao lado.
 */
export function BankLogo({ name, bankId, color = '#64748b', size = 40, className }: BankLogoProps) {
  const src = resolveBankLogoUrl({ bankId, bankName: name })
  const [failed, setFailed] = useState(false)
  const showImage = Boolean(src) && !failed

  return (
    <span
      aria-hidden
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[24%] select-none',
        // Contorno sutil por cima da imagem: separa logos de fundo branco do cartão.
        'after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:ring-1 after:ring-inset after:ring-black/10 dark:after:ring-white/10',
        className,
      )}
      style={{
        width: size,
        height: size,
        ...(showImage ? {} : { backgroundColor: color, color: readableTextOn(color) }),
      }}
    >
      {showImage ? (
        <Image
          src={src!}
          alt=""
          width={size}
          height={size}
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="font-mono font-semibold tracking-wide" style={{ fontSize: Math.round(size * 0.32) }}>
          {bankInitials(name)}
        </span>
      )}
    </span>
  )
}
