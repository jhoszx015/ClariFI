'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { AuthFormShell } from '@/components/auth/auth-form-shell'
import {
  SlingshotPasswordField,
  type SlingshotPasswordHandle,
} from '@/components/auth/slingshot-password-field'
import { SignInTrace } from '@/components/auth/sign-in-trace'
import { ClariMark } from '@/components/clarifi/wordmark'
import { useAuthStore } from '@/lib/store/auth-store'
import { playSound } from '@/lib/sound/ui-sounds'

const LABEL = 'font-mono text-[10.5px] font-normal uppercase tracking-[0.12em] text-muted-foreground'

export default function LoginPage() {
  const router = useRouter()
  const { login, isLoading } = useAuthStore()
  const userName = useAuthStore((s) => s.user?.name)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [error, setError] = useState('')
  const [signedIn, setSignedIn] = useState(false)
  const passwordRef = useRef<SlingshotPasswordHandle>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!email || !password) {
      setError('Preencha e-mail e senha para entrar.')
      playSound('error')
      return
    }

    const success = await login(email, password)

    if (success) {
      setSignedIn(true)
      playSound('success')
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.setTimeout(() => router.push('/dashboard'), reduced ? 250 : 1500)
    } else {
      // Senha recusada: os pontos caem até o chão do cartão.
      await passwordRef.current?.fall()
      setError('E-mail ou senha não conferem. Tente de novo.')
    }
  }

  return (
    <AuthFormShell>
      <Card className="relative w-full max-w-md gap-0 overflow-hidden border-border/60 py-0 shadow-lg">
        {signedIn ? <SignInTrace name={userName} /> : null}

        <CardHeader className="space-y-3 px-7 pb-5 pt-7">
          <ClariMark className="h-7 w-7" />
          <div className="space-y-1.5">
            <h1 className="font-display text-[2rem] font-normal leading-[1.05] tracking-[-0.02em] text-foreground">
              Bem-vindo <em>de volta</em>
            </h1>
            <p className="text-sm text-muted-foreground">Seu registro continua de onde você parou.</p>
          </div>
        </CardHeader>

        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="space-y-4 px-7">
            <div className="space-y-2">
              <Label htmlFor="email" className={LABEL}>
                E-mail
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading || signedIn}
                autoComplete="email"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="password" className={LABEL}>
                  Senha
                </Label>
                <Link
                  href="/recuperar-senha"
                  className="text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-ink hover:underline"
                >
                  Esqueceu a senha?
                </Link>
              </div>
              <SlingshotPasswordField
                ref={passwordRef}
                id="password"
                value={password}
                onChange={setPassword}
                disabled={isLoading || signedIn}
                placeholder="Sua senha"
                meter={false}
                autoComplete="current-password"
              />
            </div>

            <p
              role="alert"
              className={
                error
                  ? 'flex items-start gap-2 text-sm text-signal'
                  : 'sr-only'
              }
            >
              {error ? <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-signal" aria-hidden /> : null}
              {error}
            </p>

            <div className="flex items-center gap-2">
              <Checkbox
                id="remember"
                checked={rememberMe}
                onCheckedChange={(checked) => {
                  setRememberMe(checked as boolean)
                  playSound('tick')
                }}
              />
              <Label htmlFor="remember" className="text-sm font-normal text-muted-foreground">
                Lembrar de mim
              </Label>
            </div>
          </CardContent>

          <CardFooter className="mt-6 flex flex-col gap-4 border-t border-border/60 px-7 pb-7 pt-5">
            <Button
              type="submit"
              className="group h-11 w-full justify-between rounded-[4px] px-4 font-mono text-xs uppercase tracking-[0.12em]"
              disabled={isLoading || signedIn}
            >
              {isLoading ? (
                <>
                  Conferindo
                  <Loader2 className="h-4 w-4 animate-spin" />
                </>
              ) : (
                <>
                  Entrar
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </>
              )}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Ainda não tem conta?{' '}
              <Link href="/cadastro" className="font-medium text-ink underline-offset-4 hover:underline">
                Criar conta
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </AuthFormShell>
  )
}
