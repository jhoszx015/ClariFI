'use client'

import { useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ClariMark } from '@/components/clarifi/wordmark'
import { useAuthStore } from '@/lib/store/auth-store'
import { useFinanceStore } from '@/lib/store/finance-store'
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
} from '@/components/ui/sidebar'
import {
  DashboardRouteEffects,
  SidebarNavGroups,
  SidebarToggleButton,
} from '@/components/clarifi/dashboard-sidebar'
import { SidebarNavScroll } from '@/components/clarifi/sidebar-nav-scroll'
import { ScrollAreaHints } from '@/components/clarifi/scroll-area-hints'
import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'
import { UserAvatar } from '@/components/profile/user-avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'
import { ThemeSwitcher } from '@/components/theme-switcher'
import { User, LogOut, Bell, ChevronUp, SlidersHorizontal } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { WelcomeOnboarding } from '@/components/clarifi/welcome-onboarding'
import { ProfileRevealScreen } from '@/components/clarifi/profile-reveal-screen'
import { DashboardProductTour } from '@/components/clarifi/dashboard-product-tour'
import { useTutorialStore } from '@/lib/store/tutorial-store'
import { AiAssistantProvider } from '@/components/clarifi/ai-assistant-context'
import { AiAssistantPanel } from '@/components/clarifi/ai-assistant-panel'
import { visibleSidebarMenu } from '@/lib/nav/dashboard-sidebar-menu'
import { useSidebarPrefs } from '@/lib/nav/sidebar-prefs'

const LOGOUT_HOME_REDIRECT_KEY = 'clarifi-logout-home'

function DashboardShellLoading() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background/90">
      <Spinner className="size-8 text-primary" />
    </div>
  )
}


export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const user = useAuthStore((state) => state.user)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const hasHydrated = useAuthStore((state) => state.hasHydrated)
  const logout = useAuthStore((state) => state.logout)
  const completeWelcomeTour = useAuthStore((state) => state.completeWelcomeTour)
  const completeDashboardTour = useAuthStore((state) => state.completeDashboardTour)
  const tutorialReplay = useTutorialStore((state) => state.replay)
  const clearTutorialReplay = useTutorialStore((state) => state.clearReplay)
  const pendingProfileReveal = useAuthStore((state) => state.pendingProfileReveal)
  const dismissProfileReveal = useAuthStore((state) => state.dismissProfileReveal)
  const financeHydrated = useFinanceStore((state) => state.financeHydrated)
  const householdEnabled = useFinanceStore((state) => state.householdEnabled)
  const menuGroups = useMemo(() => visibleSidebarMenu(householdEnabled), [householdEnabled])
  const alerts = useFinanceStore((state) => state.alerts)
  const transactionAlerts = useMemo(
    () => alerts.filter((a) => a.category === 'transaction'),
    [alerts],
  )
  const markAlertAsRead = useFinanceStore((state) => state.markAlertAsRead)

  const unreadAlerts = useMemo(
    () => transactionAlerts.filter((a) => !a.isRead).length,
    [transactionAlerts],
  )
  const showWelcome = Boolean(user && user.onboardingCompleted !== true)
  const isMobile = useIsMobile()
  const { collapsed, setCollapsed } = useSidebarPrefs()
  const iconMode = collapsed && !isMobile

  useEffect(() => {
    if (!hasHydrated || isAuthenticated) return

    try {
      if (sessionStorage.getItem(LOGOUT_HOME_REDIRECT_KEY)) {
        sessionStorage.removeItem(LOGOUT_HOME_REDIRECT_KEY)
        router.replace('/')
        return
      }
    } catch {
      /* ignore */
    }

    router.push('/login')
  }, [hasHydrated, isAuthenticated, router])

  useEffect(() => {
    if (!hasHydrated || !isAuthenticated || !user) return
    void useFinanceStore.getState().bindToUser(user.id)
  }, [hasHydrated, isAuthenticated, user?.id])

  useEffect(() => {
    document.documentElement.classList.add('dashboard-shell')
    return () => {
      document.documentElement.classList.remove('dashboard-shell')
    }
  }, [])

  if (!hasHydrated || !isAuthenticated || !user) {
    return <DashboardShellLoading />
  }

  if (showWelcome) {
    return (
      <AiAssistantProvider>
        <WelcomeOnboarding
          userName={user.name}
          onComplete={() => {
            completeWelcomeTour()
            router.replace('/dashboard')
          }}
        />
      </AiAssistantProvider>
    )
  }

  if (pendingProfileReveal && user.behavioralProfile) {
    return (
      <AiAssistantProvider>
        <ProfileRevealScreen
          profile={user.behavioralProfile}
          userName={user.name}
          onContinue={() => {
            dismissProfileReveal()
            router.replace('/dashboard')
          }}
        />
      </AiAssistantProvider>
    )
  }

  if (!financeHydrated) {
    return <DashboardShellLoading />
  }

  const handleLogout = () => {
    try {
      sessionStorage.setItem(LOGOUT_HOME_REDIRECT_KEY, '1')
    } catch {
      /* ignore */
    }
    logout()
  }

  const sidebarNav = (
    <>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              asChild
              tooltip="Painel"
              className="group-data-[collapsible=icon]:justify-center"
            >
              <Link href="/dashboard">
                <ClariMark className="h-7 w-7" />
                <div className="flex flex-col gap-1 leading-none group-data-[collapsible=icon]:sr-only">
                  <span className="font-display text-lg leading-none tracking-[-0.02em]">
                    Clari<span className="italic">FI</span>
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    Registro comportamental
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarNavScroll>
        <SidebarNavGroups groups={menuGroups} />
      </SidebarNavScroll>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg">
                  <UserAvatar
                    user={user}
                    className="h-8 w-8 shrink-0"
                    fallbackClassName="bg-primary/10 text-xs text-primary"
                  />
                  <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 leading-tight group-data-[collapsible=icon]:sr-only">
                    <span className="truncate text-sm font-medium">{user.name || 'Usuário'}</span>
                    <span className="truncate text-xs text-muted-foreground">{user.email}</span>
                  </div>
                  <ChevronUp className="h-4 w-4 shrink-0 group-data-[collapsible=icon]:hidden" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side={iconMode ? 'right' : 'top'}
                align={iconMode ? 'end' : 'start'}
                sideOffset={iconMode ? 10 : 4}
                className="w-(--radix-popper-anchor-width) min-w-56"
              >
                <DropdownMenuLabel>Minha conta</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/dashboard/perfil">
                    <User className="mr-2 h-4 w-4" />
                    Perfil
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/dashboard/perfil#preferencias">
                    <SlidersHorizontal className="mr-2 h-4 w-4" />
                    Preferências
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </>
  )

  return (
    <AiAssistantProvider>
    <SidebarProvider
      open={!collapsed}
      onOpenChange={(open) => setCollapsed(!open)}
      className="dashboard-app-shell flex h-svh min-h-0 w-full flex-row gap-3 p-3"
    >
      <DashboardRouteEffects />
      <Sidebar
        variant="inset"
        collapsible={isMobile ? 'offcanvas' : 'none'}
        // No computador o menu fica no fluxo da página; recolhido, mostra só os ícones.
        {...(!isMobile && {
          'data-state': iconMode ? 'collapsed' : 'expanded',
          'data-collapsible': iconMode ? 'icon' : '',
        })}
        className={cn(
          !isMobile &&
            'group h-full min-h-0 shrink-0 overflow-hidden rounded-xl border border-border bg-sidebar shadow-none transition-[width] duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none',
          iconMode && 'w-[calc(var(--sidebar-width-icon)+2px)]',
        )}
        data-tour="sidebar-nav"
      >
        {sidebarNav}
      </Sidebar>

      <SidebarInset
        className={cn(
          'dash-timeline-scope relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background',
          'md:!m-0 md:!shadow-none',
        )}
      >
        <header className="relative flex h-14 shrink-0 items-center gap-2 border-b border-border/60 bg-background px-3 sm:gap-4 sm:px-4">
          <span className="dash-scroll-progress" aria-hidden />
          <SidebarToggleButton />
          <div className="flex-1" />
          <div className="flex h-9 shrink-0 items-center gap-1 sm:gap-1.5">
          <ThemeSwitcher />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative shrink-0"
                type="button"
                aria-label={
                  unreadAlerts > 0
                    ? `Alertas: ${unreadAlerts} não lidos`
                    : 'Alertas'
                }
              >
                <Bell className="h-5 w-5" />
                {unreadAlerts > 0 && (
                  <Badge
                    variant="destructive"
                    className="absolute -right-1 -top-1 h-5 w-5 rounded-full p-0 text-xs"
                  >
                    {unreadAlerts}
                  </Badge>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuLabel>Notificações</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {transactionAlerts.length === 0 ? (
                <DropdownMenuItem disabled>Nenhum alerta disponível</DropdownMenuItem>
              ) : (
                transactionAlerts.slice(0, 5).map((alert) => (
                  <DropdownMenuItem
                    key={alert.id}
                    className="cursor-pointer"
                    onSelect={() => {
                      markAlertAsRead(alert.id)
                      if (alert.actionUrl) router.push(alert.actionUrl)
                    }}
                  >
                    <div className="flex flex-col gap-1">
                      <span className={!alert.isRead ? 'font-medium' : ''}>{alert.title}</span>
                    </div>
                  </DropdownMenuItem>
                ))
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/dashboard/transacoes" className="justify-center text-sm text-primary">
                  Ver transações →
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
        </header>

        <ScrollAreaHints
          className="min-h-0 flex-1"
          fadeClassName="from-background"
          srHint="Role para cima ou para baixo para ver mais da página."
          scrollClassName="dash-scroller p-4 pb-10 md:p-6 md:pb-12"
        >
          {children}
        </ScrollAreaHints>
      </SidebarInset>
    </SidebarProvider>
      <AiAssistantPanel />
      {user.dashboardTourCompleted !== true || tutorialReplay ? (
        <DashboardProductTour
          userName={user.name}
          onComplete={() => {
            completeDashboardTour()
            clearTutorialReplay()
          }}
        />
      ) : null}
    </AiAssistantProvider>
  )
}
