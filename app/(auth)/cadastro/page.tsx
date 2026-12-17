'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { AuthFormShell } from '@/components/auth/auth-form-shell'
import { getPasswordRequirements, isStrongPassword } from '@/lib/auth/password-rules'
import { useAuthStore } from '@/lib/store/auth-store'
import { Loader2, Check, X, ArrowRight } from 'lucide-react'
import {
  SlingshotPasswordField,
  type SlingshotPasswordHandle,
} from '@/components/auth/slingshot-password-field'
import { AccountCreatedMark } from '@/components/auth/account-created-mark'
import { ClariMark } from '@/components/clarifi/wordmark'
import { playSound } from '@/lib/sound/ui-sounds'

export default function RegisterPage() {
  const router = useRouter()
  const { register, isLoading } = useAuthStore()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [created, setCreated] = useState(false)
  const passwordRef = useRef<SlingshotPasswordHandle>(null)
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [error, setError] = useState('')

  const passwordRequirements = getPasswordRequirements(password, confirmPassword)
  const isPasswordValid = isStrongPassword(password, confirmPassword)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (password && !isStrongPassword(password)) {
      // Senha fraca é arremessada para fora do campo; a mensagem explica o porquê.
      const weak = getPasswordRequirements(password)
        .filter((r) => !r.valid)
        .map((r) => r.label.toLowerCase())
      setConfirmPassword('')
      await passwordRef.current?.fling()
      setError(`Essa senha não segura sua conta. Faltou: ${weak.join(', ')}.`)
      return
    }

    if (!name || !email || !password || !confirmPassword) {
      setError('Por favor, preencha todos os campos.')
      return
    }

    if (!isPasswordValid) {
      setError('As senhas não coincidem.')
      return
    }

    if (!acceptTerms) {
      setError('Você precisa aceitar os termos de uso.')
      return
    }

    const result = await register(name, email, password)

    if (result.ok) {
      setCreated(true)
      playSound('success')
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.setTimeout(() => router.push('/dashboard'), reduced ? 200 : 1300)
    } else if (result.reason === 'weak_password') {
      setError('Use uma senha forte: maiúscula, minúscula, número, caracter especial e confirmação igual.')
    } else {
      setError(
        'Este e-mail já está cadastrado. Tente entrar com sua senha ou use "Esqueceu a senha?" na tela de login.',
      )
    }
  }

  return (
    <AuthFormShell>
    <Card className="relative w-full max-w-md overflow-hidden border-border/50 shadow-lg">
      {created ? <AccountCreatedMark /> : null}
      <CardHeader className="space-y-3 px-6 pb-3 pt-6">
        <ClariMark className="h-7 w-7" />
        <div className="space-y-1.5">
          <h1 className="font-display text-[2rem] font-normal leading-[1.05] tracking-[-0.02em] text-foreground">
            Crie sua <em>conta</em>
          </h1>
          <p className="text-sm text-muted-foreground">Comece o registro do seu comportamento com dinheiro.</p>
        </div>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-3 px-6">
          {error && <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

          <div className="space-y-2">
            <Label htmlFor="name" className="font-mono text-[10.5px] font-normal uppercase tracking-[0.12em] text-muted-foreground">
              Nome completo
            </Label>
            <Input
              id="name"
              type="text"
              placeholder="Seu nome"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isLoading}
              autoComplete="name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email" className="font-mono text-[10.5px] font-normal uppercase tracking-[0.12em] text-muted-foreground">
              E-mail
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="seu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
              autoComplete="email"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="font-mono text-[10.5px] font-normal uppercase tracking-[0.12em] text-muted-foreground">
              Senha
            </Label>
            <SlingshotPasswordField
              ref={passwordRef}
              id="password"
              value={password}
              onChange={setPassword}
              disabled={isLoading || created}
              placeholder="Crie uma senha"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword" className="font-mono text-[10.5px] font-normal uppercase tracking-[0.12em] text-muted-foreground">
              Confirme a senha
            </Label>
            <Input
              id="confirmPassword"
              type="password"
              placeholder="Digite a senha novamente"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={isLoading}
              autoComplete="new-password"
            />
          </div>

          {password.length > 0 && (
            <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 rounded-lg bg-muted/50 p-2.5 sm:gap-x-3">
              {passwordRequirements.map((req) => (
                <div key={req.id} className="flex items-center gap-1.5 text-xs">
                  {req.valid ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                  ) : (
                    <X className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className={req.valid ? 'text-foreground' : 'text-muted-foreground'}>{req.label}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-start gap-2.5 pb-1 pt-2">
            <Checkbox
              id="terms"
              className="mt-0.5 shrink-0"
              checked={acceptTerms}
              onCheckedChange={(checked) => {
                setAcceptTerms(checked as boolean)
                playSound('tick')
              }}
            />
            <Label
              htmlFor="terms"
              className="cursor-pointer text-[13px] font-normal leading-5 sm:text-sm"
            >
              <span className="inline whitespace-nowrap">
                Concordo com os{' '}
                <Link href="/termos" className="text-primary hover:underline">
                  termos de uso
                </Link>{' '}
                e{' '}
                <Link href="/privacidade" className="text-primary hover:underline">
                  política de privacidade
                </Link>
              </span>
            </Label>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-3 border-t border-border/50 px-6 pb-6 pt-4">
          <Button
            type="submit"
            className="group h-11 w-full justify-between rounded-[4px] px-4 font-mono text-xs uppercase tracking-[0.12em]"
            disabled={isLoading || created}
          >
            {created ? (
              'Conta criada'
            ) : isLoading ? (
              <>
                Criando conta
                <Loader2 className="h-4 w-4 animate-spin" />
              </>
            ) : (
              <>
                Criar conta
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </>
            )}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Já tem uma conta?{' '}
            <Link href="/login" className="font-medium text-ink underline-offset-4 hover:underline">
              Entrar
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
    </AuthFormShell>
  )
}
