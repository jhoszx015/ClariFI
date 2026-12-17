'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  ArrowRight,
  ArrowUpRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  User,
} from 'lucide-react'

import { UserAvatar } from '@/components/profile/user-avatar'
import { ClariMark, Wordmark } from '@/components/clarifi/wordmark'
import { ThemeSwitcher } from '@/components/theme-switcher'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useAuthStore } from '@/lib/store/auth-store'
import { cn } from '@/lib/utils'
import {
  type LandingNavSectionId,
  useLandingScrollSpy,
  scrollToLandingTop,
  scrollToLandingSection,
  LANDING_NAV_PIN_EVENT,
} from '@/components/landing/use-landing-scroll-spy'

const NAV_ORDER: LandingNavSectionId[] = ['inicio', 'recursos', 'como-funciona', 'diagnostico']
const NAV_STEP_MS = 88

function getNavAnimationPath(from: LandingNavSectionId, to: LandingNavSectionId): LandingNavSectionId[] {
  const fromIdx = NAV_ORDER.indexOf(from)
  const toIdx = NAV_ORDER.indexOf(to)
  if (fromIdx < 0 || toIdx < 0) return [to]
  if (fromIdx === toIdx) return [to]

  const path: LandingNavSectionId[] = []
  const step = fromIdx < toIdx ? 1 : -1
  for (let i = fromIdx + step; ; i += step) {
    path.push(NAV_ORDER[i])
    if (i === toIdx) break
  }
  return path
}

const NAV_ITEMS: {
  id: LandingNavSectionId
  label: string
  kind: 'top' | 'hash'
  hash?: 'recursos' | 'como-funciona' | 'diagnostico'
}[] = [
  { id: 'inicio', label: 'Início', kind: 'top' },
  { id: 'recursos', label: 'Recursos', kind: 'hash', hash: 'recursos' },
  { id: 'como-funciona', label: 'Como funciona', kind: 'hash', hash: 'como-funciona' },
  { id: 'diagnostico', label: 'Diagnóstico', kind: 'hash', hash: 'diagnostico' },
]

function navLinkClass(active: boolean) {
  return cn(
    'relative z-10 font-mono text-[11.5px] uppercase tracking-[0.12em] transition-colors duration-200 ease-out',
    active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
  )
}

export function LandingHeader() {
  const router = useRouter()
  const pathname = usePathname()
  const hasHydrated = useAuthStore((s) => s.hasHydrated)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)

  const [open, setOpen] = React.useState(false)

  const sessionUser =
    hasHydrated && isAuthenticated && user ? user : null
  const showAccountMenu = !!sessionUser

  const handleLogout = React.useCallback(() => {
    logout()
    setOpen(false)
    router.push('/')
    router.refresh()
  }, [logout, router])
  const isHome = pathname === '/'

  const scrollSpyId = useLandingScrollSpy(isHome)
  const [navOverrideId, setNavOverrideId] = React.useState<LandingNavSectionId | null>(null)
  const [isNavAnimating, setIsNavAnimating] = React.useState(false)
  const programmaticScrollRef = React.useRef(false)
  const programmaticScrollTimerRef = React.useRef<number | null>(null)
  const navAnimTimersRef = React.useRef<number[]>([])
  const animTargetRef = React.useRef<LandingNavSectionId | null>(null)
  const activeNavIdRef = React.useRef<LandingNavSectionId>('inicio')

  const clearNavAnimation = React.useCallback(() => {
    navAnimTimersRef.current.forEach((id) => window.clearTimeout(id))
    navAnimTimersRef.current = []
    setIsNavAnimating(false)
  }, [])

  const beginProgrammaticScroll = React.useCallback(() => {
    programmaticScrollRef.current = true
    if (programmaticScrollTimerRef.current !== null) {
      window.clearTimeout(programmaticScrollTimerRef.current)
    }
    programmaticScrollTimerRef.current = window.setTimeout(() => {
      programmaticScrollRef.current = false
      programmaticScrollTimerRef.current = null
    }, 1200)
  }, [])

  const animateNavTo = React.useCallback(
    (targetId: LandingNavSectionId) => {
      clearNavAnimation()
      beginProgrammaticScroll()

      const fromId = activeNavIdRef.current
      const path = getNavAnimationPath(fromId, targetId)
      animTargetRef.current = targetId
      setIsNavAnimating(true)

      path.forEach((id, index) => {
        const timer = window.setTimeout(() => {
          setNavOverrideId(id)
        }, index * NAV_STEP_MS)
        navAnimTimersRef.current.push(timer)
      })

      const finishTimer = window.setTimeout(() => {
        setNavOverrideId(targetId)
        setIsNavAnimating(false)
      }, Math.max(0, (path.length - 1) * NAV_STEP_MS + NAV_STEP_MS * 0.6))
      navAnimTimersRef.current.push(finishTimer)
    },
    [beginProgrammaticScroll, clearNavAnimation],
  )

  React.useEffect(() => {
    const onPin = (event: Event) => {
      const id = (event as CustomEvent<LandingNavSectionId>).detail
      if (id) animateNavTo(id)
    }

    window.addEventListener(LANDING_NAV_PIN_EVENT, onPin)
    return () => window.removeEventListener(LANDING_NAV_PIN_EVENT, onPin)
  }, [animateNavTo])

  React.useEffect(() => {
    if (!animTargetRef.current) return
    if (scrollSpyId === animTargetRef.current) {
      animTargetRef.current = null
      setNavOverrideId(null)
      clearNavAnimation()
    }
  }, [scrollSpyId, clearNavAnimation])

  React.useEffect(() => {
    const releaseOnUserScroll = () => {
      if (programmaticScrollRef.current) return
      animTargetRef.current = null
      setNavOverrideId(null)
      clearNavAnimation()
    }

    window.addEventListener('wheel', releaseOnUserScroll, { passive: true })
    window.addEventListener('touchmove', releaseOnUserScroll, { passive: true })

    return () => {
      window.removeEventListener('wheel', releaseOnUserScroll)
      window.removeEventListener('touchmove', releaseOnUserScroll)
      if (programmaticScrollTimerRef.current !== null) {
        window.clearTimeout(programmaticScrollTimerRef.current)
      }
      clearNavAnimation()
    }
  }, [clearNavAnimation])

  const activeNavId: LandingNavSectionId | null = isHome ? (navOverrideId ?? scrollSpyId) : null
  React.useLayoutEffect(() => {
    activeNavIdRef.current = activeNavId ?? 'inicio'
  }, [activeNavId])
  const showIndicator = activeNavId !== null && isHome

  const navRowRef = React.useRef<HTMLDivElement>(null)
  const labelRefs = React.useRef<Partial<Record<LandingNavSectionId, HTMLElement | null>>>({})
  const [indicator, setIndicator] = React.useState({ x: 0, w: 0 })

  const measureIndicator = React.useCallback(() => {
    if (!showIndicator || !navRowRef.current || !activeNavId) {
      setIndicator({ x: 0, w: 0 })
      return
    }
    const row = navRowRef.current
    const labelEl = labelRefs.current[activeNavId]
    if (!labelEl) {
      return
    }
    const rowRect = row.getBoundingClientRect()
    const textRect = labelEl.getBoundingClientRect()
    const BAR_MIN = 26
    const BAR_MAX = 48
    const barW = Math.min(Math.max(textRect.width * 0.58, BAR_MIN), BAR_MAX)
    const cx = textRect.left + textRect.width / 2 - rowRect.left
    const x = cx - barW / 2
    setIndicator({ x, w: barW })
  }, [activeNavId, showIndicator])

  React.useLayoutEffect(() => {
    measureIndicator()
    const rafId = window.requestAnimationFrame(measureIndicator)
    return () => window.cancelAnimationFrame(rafId)
  }, [measureIndicator, pathname, activeNavId])

  React.useEffect(() => {
    if (!navRowRef.current) return
    const ro = new ResizeObserver(() => {
      measureIndicator()
    })
    ro.observe(navRowRef.current)
    window.addEventListener('orientationchange', measureIndicator, { passive: true })
    return () => {
      ro.disconnect()
      window.removeEventListener('orientationchange', measureIndicator)
    }
  }, [measureIndicator])

  const setLabelRef = React.useCallback(
    (id: LandingNavSectionId): React.RefCallback<HTMLSpanElement> =>
      (node) => {
        labelRefs.current[id] = node
        if (node) requestAnimationFrame(measureIndicator)
      },
    [measureIndicator],
  )

  const desktopLabel = (itemId: LandingNavSectionId, text: string) => (
    <span ref={setLabelRef(itemId)} className="inline-block">
      {text}
    </span>
  )

  const handleHashNav = (
    navId: LandingNavSectionId,
    hash: 'recursos' | 'como-funciona' | 'diagnostico',
    closeMobile?: boolean,
  ) => {
    if (isHome) {
      scrollToLandingSection(hash)
    } else {
      animateNavTo(navId)
    }
    if (closeMobile) setOpen(false)
  }

  const handleInicio = (closeMobile?: boolean) => {
    if (isHome) {
      scrollToLandingTop()
    } else {
      animateNavTo('inicio')
      router.push('/')
    }
    if (closeMobile) setOpen(false)
  }

  const renderDesktopNavControl = (item: (typeof NAV_ITEMS)[number]) => {
    const active = activeNavId === item.id

    if (item.kind === 'top') {
      if (isHome) {
        return (
          <button
            key={item.id}
            type="button"
            className={cn(navLinkClass(active), 'cursor-pointer bg-transparent')}
            onClick={() => handleInicio()}
          >
            {desktopLabel(item.id, item.label)}
          </button>
        )
      }
      return (
        <Link key={item.id} href="/" className={navLinkClass(active)}>
          {desktopLabel(item.id, item.label)}
        </Link>
      )
    }

    if (item.kind === 'hash' && item.hash) {
      if (!isHome) {
        return (
          <Link
            key={item.id}
            href={`/#${item.hash}`}
            className={navLinkClass(active)}
            scroll={false}
          >
            {desktopLabel(item.id, item.label)}
          </Link>
        )
      }
      return (
        <button
          key={item.id}
          type="button"
          className={cn(navLinkClass(active), 'cursor-pointer bg-transparent')}
          onClick={() => item.hash && handleHashNav(item.id, item.hash)}
        >
          {desktopLabel(item.id, item.label)}
        </button>
      )
    }

    return null
  }

  const renderMobileNavControl = (item: (typeof NAV_ITEMS)[number]) => {
    const active = activeNavId === item.id

    if (item.kind === 'top') {
      if (isHome) {
        return (
          <button
            key={item.id}
            type="button"
            className={cn(
              'rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors',
              active ? 'bg-primary/10 text-foreground' : 'text-foreground hover:bg-muted',
            )}
            onClick={() => handleInicio(true)}
          >
            {item.label}
          </button>
        )
      }
      return (
        <Link
          key={item.id}
          href="/"
          onClick={() => setOpen(false)}
          className={cn(
            'rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
            active ? 'bg-primary/10 text-foreground' : 'text-foreground hover:bg-muted',
          )}
        >
          {item.label}
        </Link>
      )
    }

    if (item.kind === 'hash' && item.hash) {
      if (!isHome) {
        return (
          <Link
            key={item.id}
            href={`/#${item.hash}`}
            scroll={false}
            onClick={() => setOpen(false)}
            className={cn(
              'block rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
              active ? 'bg-primary/10 text-foreground' : 'text-foreground hover:bg-muted',
            )}
          >
            {item.label}
          </Link>
        )
      }
      return (
        <button
          key={item.id}
          type="button"
          className={cn(
            'w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors',
            active ? 'bg-primary/10 text-foreground' : 'text-foreground hover:bg-muted',
          )}
          onClick={() => item.hash && handleHashNav(item.id, item.hash, true)}
        >
          {item.label}
        </button>
      )
    }

    return null
  }

  return (
    <nav className="sticky top-0 z-50 border-b border-foreground/10 bg-background/75 backdrop-blur-md">
      {isHome ? <span className="scroll-progress" aria-hidden /> : null}
      <div className="relative mx-auto flex h-16 max-w-7xl items-center px-4 sm:px-6 lg:px-8">
        <Link href="/" className="relative z-10 flex min-w-0 shrink-0 items-center gap-2">
          <Wordmark />
        </Link>

        <div
          className="pointer-events-none absolute inset-x-0 top-0 hidden h-16 justify-center md:flex"
          aria-label="Navegação principal"
        >
          <div ref={navRowRef} className="pointer-events-auto relative flex items-end gap-8 self-stretch pb-2">
            {NAV_ITEMS.map((item) => renderDesktopNavControl(item))}
            {showIndicator ? (
              <span
                aria-hidden
                className="pointer-events-none absolute bottom-0 left-0 z-0 h-px bg-ink"
                style={{
                  width: Math.max(indicator.w, 1),
                  transform: `translate3d(${indicator.x}px, 0, 0)`,
                  opacity: indicator.w > 0 ? 1 : 0,
                  transition: isNavAnimating
                    ? `transform ${NAV_STEP_MS - 12}ms cubic-bezier(0.45, 0, 0.55, 1), width ${NAV_STEP_MS - 12}ms cubic-bezier(0.45, 0, 0.55, 1), opacity 100ms ease-out`
                    : 'transform 200ms cubic-bezier(0.42, 0, 0.58, 1), width 200ms cubic-bezier(0.42, 0, 0.58, 1), opacity 120ms ease-out',
                  willChange: 'transform, width',
                }}
              />
            ) : null}
          </div>
        </div>

        <div className="relative z-10 ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
          {!hasHydrated ? (
            <div
              className="hidden h-9 w-[clamp(180px,32vw,15rem)] rounded-md bg-muted/45 sm:block"
              aria-busy="true"
              aria-label="Carregando sessão"
            />
          ) : showAccountMenu && sessionUser ? (
            /* Quem já entrou: a ação principal é voltar ao painel; a conta vira só o avatar. */
            <div className="hidden sm:flex sm:items-center sm:gap-2.5">
              <Link
                href="/dashboard"
                className="group inline-flex h-9 items-center gap-1.5 rounded-[3px] bg-foreground px-4 font-mono text-[11.5px] uppercase tracking-[0.12em] text-background transition-colors hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Abrir painel
                <ArrowUpRight
                  className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="relative grid h-9 w-9 place-items-center rounded-full outline-none ring-offset-2 ring-offset-background transition-shadow hover:ring-1 hover:ring-foreground/30 focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:ring-1 data-[state=open]:ring-ink"
                    aria-label={`Conta de ${sessionUser.name?.trim() || 'usuário'}`}
                  >
                    <UserAvatar
                      user={sessionUser}
                      className="h-9 w-9"
                      fallbackClassName="bg-ink/10 text-[11px] font-medium text-ink"
                    />
                    <span
                      className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-success"
                      aria-hidden
                    />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60 p-1.5" sideOffset={8}>
                  <DropdownMenuLabel className="px-2 py-2 font-normal">
                    <span className="block truncate text-sm font-medium text-foreground">
                      {sessionUser.name?.trim() || 'Usuário'}
                    </span>
                    {sessionUser.email ? (
                      <span className="block truncate font-mono text-[11px] text-muted-foreground">
                        {sessionUser.email}
                      </span>
                    ) : null}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard/perfil" className="cursor-pointer">
                      <User className="h-4 w-4" />
                      Perfil
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard/perfil#preferencias" className="cursor-pointer">
                      <Settings className="h-4 w-4" />
                      Preferências
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-muted-foreground">
                    <LogOut className="h-4 w-4" />
                    Sair desta conta
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <div className="hidden sm:flex sm:items-center sm:gap-3">
              <Link
                href="/login"
                className="inline-flex h-9 items-center px-2 font-mono text-[11.5px] uppercase tracking-[0.12em] text-foreground transition-colors hover:text-ink"
              >
                Entrar
              </Link>
              <Link
                href="/cadastro"
                className="group inline-flex h-9 items-center gap-1.5 rounded-[3px] bg-foreground px-4 font-mono text-[11.5px] uppercase tracking-[0.12em] text-background transition-colors hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Começar agora
                <ArrowUpRight
                  className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            </div>
          )}

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="md:hidden" aria-label="Abrir menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="flex w-[min(100vw-2rem,20rem)] flex-col gap-6">
              <SheetHeader className="text-left">
                <SheetTitle className="flex items-center gap-2">
                  <ClariMark />
                  Menu
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1" aria-label="Navegação principal">
                {NAV_ITEMS.map((item) => renderMobileNavControl(item))}
              </nav>
              <div className="mt-auto flex flex-col gap-2 border-t border-border pt-6">
                {!hasHydrated ? (
                  <div className="h-24 rounded-lg bg-muted/50" aria-busy="true" aria-label="Carregando sessão" />
                ) : showAccountMenu && sessionUser ? (
                  <>
                    <div className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5">
                      <UserAvatar
                        user={sessionUser}
                        className="h-10 w-10"
                        fallbackClassName="bg-primary/10 text-sm font-medium text-primary"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">
                          {sessionUser.name?.trim() || 'Usuário'}
                        </p>
                      </div>
                    </div>
                    <Link href="/dashboard" onClick={() => setOpen(false)}>
                      <Button variant="default" className="w-full gap-2 justify-start">
                        <LayoutDashboard className="h-4 w-4" />
                        Abrir painel
                      </Button>
                    </Link>
                    <Link href="/dashboard/perfil" onClick={() => setOpen(false)}>
                      <Button variant="outline" className="w-full gap-2 justify-start">
                        <User className="h-4 w-4" />
                        Perfil
                      </Button>
                    </Link>
                    <Link href="/dashboard/perfil#preferencias" onClick={() => setOpen(false)}>
                      <Button variant="outline" className="w-full gap-2 justify-start">
                        <Settings className="h-4 w-4" />
                        Preferências
                      </Button>
                    </Link>
                    <Button variant="ghost" className="w-full gap-2 text-muted-foreground" type="button" onClick={handleLogout}>
                      <LogOut className="h-4 w-4" />
                      Sair desta conta
                    </Button>
                  </>
                ) : (
                  <>
                    <Link href="/login" onClick={() => setOpen(false)}>
                      <Button variant="outline" className="w-full">
                        Entrar
                      </Button>
                    </Link>
                    <Link href="/cadastro" onClick={() => setOpen(false)}>
                      <Button className="w-full gap-1">
                        Começar agora
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
          <ThemeSwitcher />
        </div>
      </div>
    </nav>
  )
}
