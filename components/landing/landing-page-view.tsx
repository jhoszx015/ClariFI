'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { LazyMotion, domAnimation, m, useReducedMotion, useScroll, useSpring } from 'framer-motion'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { LandingHeader } from '@/components/landing-header'
import { IntroSplash } from '@/components/landing/intro-splash'
import { RecorderTrace } from '@/components/landing/recorder-trace'
import { PenCursor } from '@/components/landing/pen-cursor'
import { Wordmark } from '@/components/clarifi/wordmark'
import { useAuthStore } from '@/lib/store/auth-store'
import {
  handleLandingHashLink,
  scrollToLandingSection,
} from '@/components/landing/use-landing-scroll-spy'

const INTRO_SESSION_KEY = 'clarifi.landingIntroDone'

/** Quem já entrou vê o caminho de volta ao painel em vez de "criar conta". */
function useSignedIn() {
  return useAuthStore((s) => s.hasHydrated && s.isAuthenticated && !!s.user)
}

/** Rótulo de medida: mono, caixa alta, espaçado (linguagem de instrumento). */
const label = 'font-mono text-[11px] uppercase tracking-[0.14em]'

const STAGES = ['Registro', 'Padrão', 'Sinal', 'Decisão'] as const

const FEATURES = [
  {
    tag: 'Diagnóstico',
    title: 'Seu perfil financeiro, em poucos minutos',
    body: 'Um questionário de psicologia comportamental define o ponto de partida: como você decide, onde tende a escorregar.',
  },
  {
    tag: 'Sinais',
    title: 'Possíveis impulsos, com o motivo',
    body: 'Cada despesa é comparada com a sua média por categoria, a sua despesa típica e o horário. O sinal sempre mostra por quê.',
  },
  {
    tag: 'Orçamento',
    title: 'Um plano mensal por grupo de gasto',
    body: 'Renda, gastos fixos, flexíveis e metas no mesmo quadro, com o que sobra calculado a partir do que você registrou.',
  },
  {
    tag: 'Metas',
    title: 'Metas com projeção marcada como estimativa',
    body: 'O progresso real aparece em linha cheia; a projeção, tracejada. Você sabe o que é fato e o que é previsão.',
  },
  {
    tag: 'Coach',
    title: 'Recomendações a partir dos seus dados',
    body: 'Sugestões geradas pelas suas próprias transações e metas. A análise por IA só roda quando você autoriza.',
  },
  {
    tag: 'Importação',
    title: 'Extrato em CSV, sem digitar tudo',
    body: 'Importe um arquivo CSV do banco, confira as colunas e traga as transações para o registro.',
  },
] as const

const STEPS = [
  {
    n: '01',
    title: 'Registro',
    body: 'Você registra gastos e receitas, à mão ou por CSV. Tudo fica salvo no seu navegador.',
  },
  {
    n: '02',
    title: 'Padrão',
    body: 'O ClariFI calcula a sua despesa típica e a média de cada categoria. É a linha de base do traço.',
  },
  {
    n: '03',
    title: 'Sinal',
    body: 'Uma despesa que foge do padrão vira um possível impulso, marcado em vermelho e com os motivos listados.',
  },
  {
    n: '04',
    title: 'Decisão',
    body: 'Você decide o que fazer: ajustar o orçamento, rever uma meta ou ignorar o sinal. Nada muda sem você.',
  },
] as const

export function LandingPageView() {
  const reduceMotion = useReducedMotion()
  const [showIntro, setShowIntro] = useState(true)

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        if (window.sessionStorage.getItem(INTRO_SESSION_KEY) === '1') {
          setShowIntro(false)
        }
      } catch {
        // ignore
      }
    })
    return () => cancelAnimationFrame(id)
  }, [])

  useEffect(() => {
    const raw = window.location.hash.replace(/^#/, '')
    if (!raw) return
    const allowed = ['recursos', 'como-funciona', 'diagnostico'] as const
    if (!allowed.includes(raw as (typeof allowed)[number])) return
    const raf = requestAnimationFrame(() => {
      scrollToLandingSection(raw as (typeof allowed)[number])
    })
    return () => cancelAnimationFrame(raf)
  }, [])

  const handleIntroComplete = useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, '1')
    } catch {
      // ignore
    }
    setShowIntro(false)
  }, [])

  const introBlocking = showIntro && !reduceMotion

  return (
    <LazyMotion features={domAnimation} strict>
      <PenCursor />
      {introBlocking ? <IntroSplash onComplete={handleIntroComplete} /> : null}

      <div
        className="min-h-screen bg-transparent transition-opacity duration-500 ease-out"
        style={{ opacity: introBlocking ? 0 : 1, pointerEvents: introBlocking ? 'none' : 'auto' }}
      >
        <LandingHeader />

        <main>
          <Hero play={!introBlocking} />
          <Problem />
          <Features />
          <HowItWorks />
          <Verdict />
        </main>

        <Footer />
      </div>
    </LazyMotion>
  )
}

function Hero({ play }: { play: boolean }) {
  const signedIn = useSignedIn()
  return (
    <section className="relative flex min-h-[calc(100svh-4rem)] flex-col overflow-x-clip">
      <div className="mx-auto flex w-full max-w-[90rem] flex-1 flex-col px-5 sm:px-8 lg:px-12">
        <div className="pt-12 sm:pt-16 lg:pt-20">
          <h1 className="scroll-hero-drift font-display text-[clamp(2.4rem,10.4vw,9.5rem)] font-normal leading-[0.88] tracking-[-0.03em] text-foreground">
            Finanças <span className="italic">com</span>
            <br />
            comportamento
          </h1>

          <div className="mt-8 flex max-w-3xl flex-col gap-6 sm:mt-10 sm:flex-row sm:items-end sm:justify-between sm:gap-10">
            <p className="max-w-[34ch] font-mono text-[13px] uppercase leading-relaxed tracking-[0.08em] text-muted-foreground">
              Registro de gastos, metas e um detector que explica cada possível impulso.
            </p>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Link
                href={signedIn ? '/dashboard' : '/cadastro'}
                className="group inline-flex h-11 items-center gap-2 rounded-[3px] bg-foreground px-5 font-mono text-[12px] uppercase tracking-[0.12em] text-background transition-colors hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {signedIn ? 'Abrir meu painel' : 'Começar agora'}
                <ArrowUpRight
                  className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
              <a
                href="#como-funciona"
                onClick={(e) => handleLandingHashLink(e, 'como-funciona')}
                className="inline-flex h-11 items-center px-1 font-mono text-[12px] uppercase tracking-[0.12em] text-foreground underline decoration-foreground/25 underline-offset-[6px] transition-colors hover:decoration-ink"
              >
                Como funciona
              </a>
            </div>
          </div>
        </div>

        <div className="relative mt-10 min-h-[200px] flex-1 sm:mt-12">
          <div className="absolute inset-x-0 bottom-6 top-0">
            <RecorderTrace play={play} />
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-foreground/15 py-4 sm:flex-row sm:items-center sm:justify-between">
          <ol className={`${label} flex flex-wrap items-center gap-x-3 gap-y-1 text-foreground`} aria-label="Etapas do registro">
            {STAGES.map((stage, i) => (
              <li key={stage} className="flex items-center gap-3">
                <span>
                  <span className="text-muted-foreground">0{i + 1}</span> {stage}
                </span>
                {i < STAGES.length - 1 ? (
                  <span className="h-px w-6 bg-foreground/30" aria-hidden />
                ) : null}
              </li>
            ))}
          </ol>
          <p className={`${label} flex items-center gap-4 text-muted-foreground`}>
            <span className="inline-flex items-center gap-2">
              <span className="h-[2px] w-5 bg-ink" aria-hidden /> Registrado
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-5 border-t border-dashed border-ink" aria-hidden /> Estimativa
            </span>
          </p>
        </div>
      </div>
    </section>
  )
}

function Problem() {
  const items = [
    'Compras por impulso que você só percebe depois.',
    'Metas que nunca saem do papel.',
    'A sensação de que o dinheiro some sem explicação.',
    'Hábitos que não mudam, mesmo conhecendo os erros.',
  ]
  return (
    <section className="scroll-rule border-t border-foreground/15">
      <div className="mx-auto grid max-w-[90rem] gap-10 px-5 py-20 sm:px-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-16 md:py-28 lg:px-12">
        <div>
          <h2 className="scroll-rise font-display text-[clamp(2.4rem,5vw,4.25rem)] font-normal leading-[0.98] tracking-[-0.02em] text-balance">
            Você sabe para onde vai o seu dinheiro?
          </h2>
          <p className="mt-6 max-w-[52ch] text-[17px] leading-relaxed text-muted-foreground">
            Planilhas e apps de controle mostram números. O ClariFI mostra o comportamento por trás deles:
            quando você gasta, quanto foge do seu padrão e por quê.
          </p>
        </div>
        <ul className="self-end border-t border-foreground/15">
          {items.map((item) => (
            <li
              key={item}
              className="flex items-baseline gap-4 border-b border-foreground/15 py-4 text-[17px] leading-snug"
            >
              <span className="scroll-pop h-1.5 w-1.5 shrink-0 translate-y-[-2px] rounded-full bg-signal" aria-hidden />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Features() {
  return (
    <section id="recursos" className="scroll-rule scroll-mt-16 border-t border-foreground/15 bg-background/40">
      <div className="mx-auto max-w-[90rem] px-5 py-20 sm:px-8 md:py-28 lg:px-12">
        <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-16">
          <h2 className="scroll-rise font-display text-[clamp(2.4rem,5vw,4.25rem)] font-normal leading-[0.98] tracking-[-0.02em] text-balance">
            O que o ClariFI registra
          </h2>
          <p className="max-w-[52ch] self-end text-[17px] leading-relaxed text-muted-foreground">
            Ferramentas que já funcionam no app, ligadas pelo mesmo registro. Nenhuma depende de conta
            bancária conectada.
          </p>
        </div>

        <dl className="mt-14 border-t border-foreground/20">
          {FEATURES.map((f) => (
            <div
              key={f.tag}
              className="scroll-row group grid gap-2 border-b border-foreground/15 py-6 transition-colors duration-300 hover:bg-foreground/[0.025] md:grid-cols-[10rem_minmax(0,5fr)_minmax(0,6fr)] md:gap-10 md:py-7"
            >
              <dt className={`${label} pt-1.5 text-muted-foreground transition-colors group-hover:text-ink`}>
                {f.tag}
              </dt>
              <dd className="font-display text-[1.65rem] leading-[1.1] tracking-[-0.01em]">{f.title}</dd>
              <dd className="max-w-[56ch] text-[15px] leading-relaxed text-muted-foreground">{f.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

function HowItWorks() {
  const ref = useRef<HTMLOListElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 75%', 'end 60%'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 })

  return (
    <section id="como-funciona" className="scroll-rule scroll-mt-16 border-t border-foreground/15">
      <div className="mx-auto max-w-[90rem] px-5 py-20 sm:px-8 md:py-28 lg:px-12">
        <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-16">
          <h2 className="scroll-rise font-display text-[clamp(2.4rem,5vw,4.25rem)] font-normal leading-[0.98] tracking-[-0.02em] text-balance">
            Como o registro funciona
          </h2>
          <p className="max-w-[52ch] self-end text-[17px] leading-relaxed text-muted-foreground">
            Quatro etapas, sempre nesta ordem. A pena só marca um sinal depois que existe um padrão para comparar.
          </p>
        </div>

        <ol ref={ref} className="relative mt-14 md:ml-[10rem]">
          {/* Margem do registrador: a linha da pena desce conforme a leitura avança. */}
          <span className="absolute bottom-0 left-[0.3rem] top-0 w-px bg-foreground/15 md:-left-[5.5rem]" aria-hidden />
          <m.span
            className="absolute bottom-0 left-[0.3rem] top-0 w-px origin-top bg-ink md:-left-[5.5rem]"
            style={{ scaleY: reduce ? 1 : progress }}
            aria-hidden
          />
          {STEPS.map((s) => (
            <li
              key={s.n}
              className="relative grid gap-2 border-b border-foreground/15 py-8 pl-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-10 md:pl-0"
            >
              <span
                className={
                  s.title === 'Sinal'
                    ? 'scroll-pop absolute left-0 top-[2.1rem] h-[0.6rem] w-[0.6rem] rounded-full bg-signal md:-left-[5.8rem] md:top-[2.75rem]'
                    : 'scroll-pop absolute left-0 top-[2.1rem] h-[0.6rem] w-[0.6rem] rounded-full border border-ink bg-background md:-left-[5.8rem] md:top-[2.75rem]'
                }
                aria-hidden
              />
              <span className={`${label} text-muted-foreground md:absolute md:-left-[10rem] md:top-[2.55rem]`}>
                {s.n}
              </span>
              <h3 className="font-display text-[2rem] leading-[1.05] tracking-[-0.015em]">{s.title}</h3>
              <p className="max-w-[56ch] text-[16px] leading-relaxed text-muted-foreground md:pt-2">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Verdict() {
  const signedIn = useSignedIn()
  return (
    <section id="diagnostico" className="scroll-sheet scroll-mt-16 border-t border-foreground/15 bg-foreground text-background">
      <div className="mx-auto grid max-w-[90rem] gap-12 px-5 py-20 sm:px-8 md:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] md:items-end md:py-28 lg:px-12">
        <div>
          <h2 className="scroll-rise font-display text-[clamp(2.8rem,7vw,6rem)] font-normal leading-[0.92] tracking-[-0.025em] text-balance">
            Qual é o seu <span className="italic">padrão</span>?
          </h2>
          <p className="mt-6 max-w-[50ch] text-[17px] leading-relaxed text-background/70">
            {signedIn
              ? 'Faça ou refaça o diagnóstico comportamental. Ele leva poucos minutos e atualiza a linha de base de tudo o que o ClariFI registra.'
              : 'Crie a conta e faça o diagnóstico comportamental. Ele leva poucos minutos e define a linha de base de tudo o que o ClariFI registra depois.'}
          </p>
        </div>
        <div className="flex flex-col gap-4">
          <Link
            href={signedIn ? '/dashboard/diagnostico' : '/cadastro'}
            className="group inline-flex h-14 items-center justify-between gap-4 rounded-[3px] bg-background px-6 font-mono text-[12px] uppercase tracking-[0.14em] text-foreground transition-colors hover:bg-[color-mix(in_oklch,var(--background)_88%,var(--ink))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-background"
          >
            Fazer o diagnóstico
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
          </Link>
          <Link
            href={signedIn ? '/dashboard' : '/login'}
            className={`${label} inline-flex h-10 items-center text-background/70 underline decoration-background/30 underline-offset-[6px] transition-colors hover:text-background`}
          >
            {signedIn ? 'Ir para o painel' : 'Já tenho conta · Entrar'}
          </Link>
          <p className={`${label} mt-4 border-t border-background/20 pt-4 leading-relaxed text-background/55`}>
            Projeto acadêmico · seus dados ficam no seu navegador
          </p>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  const signedIn = useSignedIn()
  const link = 'text-sm text-muted-foreground transition-colors hover:text-foreground'
  return (
    <footer className="border-t border-foreground/15">
      <div className="mx-auto grid max-w-[90rem] gap-10 px-5 py-12 sm:px-8 md:grid-cols-[minmax(0,5fr)_repeat(2,minmax(0,2fr))] lg:px-12">
        <div>
          <Wordmark />
          <p className="mt-4 max-w-[40ch] text-sm leading-relaxed text-muted-foreground">
            Gestão financeira comportamental: diagnóstico, sinais explicados e metas, para mudar hábitos e não
            apenas registrar gastos.
          </p>
        </div>
        <nav aria-label="Produto">
          <h3 className={`${label} text-foreground`}>Produto</h3>
          <ul className="mt-4 space-y-2">
            <li>
              <a href="#recursos" className={link} onClick={(e) => handleLandingHashLink(e, 'recursos')}>
                Recursos
              </a>
            </li>
            <li>
              <a href="#como-funciona" className={link} onClick={(e) => handleLandingHashLink(e, 'como-funciona')}>
                Como funciona
              </a>
            </li>
            <li>
              <Link href={signedIn ? '/dashboard' : '/login'} className={link}>
                {signedIn ? 'Painel' : 'Entrar'}
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-label="Legal">
          <h3 className={`${label} text-foreground`}>Legal</h3>
          <ul className="mt-4 space-y-2">
            <li>
              <Link href="/termos" className={link}>
                Termos de Uso
              </Link>
            </li>
            <li>
              <Link href="/privacidade" className={link}>
                Política de Privacidade
              </Link>
            </li>
            <li>
              <Link href="/contato" className={link}>
                Contato
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="mx-auto max-w-[90rem] px-5 sm:px-8 lg:px-12">
        <p className={`${label} border-t border-foreground/15 py-6 text-muted-foreground`}>
          © {new Date().getFullYear()} ClariFI · Projeto acadêmico
        </p>
      </div>
    </footer>
  )
}
